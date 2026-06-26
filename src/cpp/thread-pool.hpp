#pragma once

#include <vector>
#include <deque>
#include <thread>
#include <mutex>
#include <condition_variable>
#include <future>
#include <functional>
#include <concepts>
#include <memory>
#include <algorithm>
#include <random>

namespace kairos {

// Thread-local index to identify worker threads
inline thread_local int worker_index = -1;

class WorkStealingQueue {
private:
    std::deque<std::function<void()>> queue;
    mutable std::mutex mutex;

public:
    WorkStealingQueue() = default;
    
    // Disable copy/move because std::mutex is non-copyable and non-movable
    WorkStealingQueue(const WorkStealingQueue&) = delete;
    WorkStealingQueue& operator=(const WorkStealingQueue&) = delete;

    void push(std::function<void()> task) {
        std::lock_guard<std::mutex> lock(mutex);
        queue.push_back(std::move(task));
    }

    bool pop(std::function<void()>& task) {
        std::lock_guard<std::mutex> lock(mutex);
        if (queue.empty()) return false;
        task = std::move(queue.back()); // LIFO for local worker (excellent cache locality)
        queue.pop_back();
        return true;
    }

    bool steal(std::function<void()>& task) {
        std::lock_guard<std::mutex> lock(mutex);
        if (queue.empty()) return false;
        task = std::move(queue.front()); // FIFO for stealing (steals the oldest/largest task)
        queue.pop_front();
        return true;
    }

    bool empty() const {
        std::lock_guard<std::mutex> lock(mutex);
        return queue.empty();
    }
};

class ThreadPool {
public:
    explicit ThreadPool(size_t num_threads = std::thread::hardware_concurrency()) {
        queues.reserve(num_threads);
        for (size_t i = 0; i < num_threads; ++i) {
            queues.push_back(std::make_unique<WorkStealingQueue>());
        }

        workers.reserve(num_threads);
        for (size_t i = 0; i < num_threads; ++i) {
            workers.emplace_back([this, i](std::stop_token stop) {
                worker_loop(i, stop);
            });
        }
    }

    ~ThreadPool() {
        for (auto& worker : workers) {
            worker.request_stop();
        }
        cv.notify_all();
        workers.clear(); // Explicitly join all threads before members are destroyed
    }

    // Submit a task to the pool, returns a future to the result
    template <typename F, typename... Args>
    auto submit(F&& f, Args&&... args) 
        -> std::future<std::invoke_result_t<F, Args...>> 
    {
        using return_type = std::invoke_result_t<F, Args...>;

        auto task = std::make_shared<std::packaged_task<return_type()>>(
            std::bind(std::forward<F>(f), std::forward<Args>(args)...)
        );
        
        std::future<return_type> res = task->get_future();
        
        // If called from a worker thread, push to its local queue
        if (worker_index >= 0 && static_cast<size_t>(worker_index) < queues.size()) {
            queues[worker_index]->push([task]() { (*task)(); });
        } else {
            // Distribute external tasks round-robin or randomly to balance load
            static thread_local std::mt19937 rand_gen(std::random_device{}());
            std::uniform_int_distribution<size_t> dist(0, queues.size() - 1);
            queues[dist(rand_gen)]->push([task]() { (*task)(); });
        }
        
        cv.notify_one(); // Wake one idle worker — others will steal if needed
        return res;
    }

    // Rayon-style join: executes f1 and f2 in parallel, running f1 on the current thread and f2 on another thread
    template <typename F1, typename F2>
    void join(F1&& f1, F2&& f2) {
        auto fut2 = submit(std::forward<F2>(f2));
        f1(); // Execute f1 immediately on the caller's thread (no context switch!)
        fut2.wait(); // Block until f2 completes
    }

    // Rayon-style parallel-for with dynamic chunking to minimize task submission overhead.
    // INVARIANT: This method blocks until all chunks complete. The `func` reference
    // is guaranteed alive for the full duration — callers may pass temporaries safely.
    template <typename Index, typename Func>
        requires std::integral<Index> && std::invocable<Func, Index>
    void parallel_for(Index start, Index end, Func&& func) {
        if (start >= end) return;
        
        size_t range_size = static_cast<size_t>(end - start);
        size_t num_workers = workers.size();
        if (num_workers == 0) num_workers = 1;
        
        // Dynamic chunking: aim for ~4 chunks per worker to balance scheduling overhead and load balancing
        size_t chunks_per_worker = 4;
        size_t target_chunks = num_workers * chunks_per_worker;
        size_t chunk_size = std::max<size_t>(1, range_size / target_chunks);
        
        std::vector<std::future<void>> futures;
        futures.reserve(range_size / chunk_size + 1);

        for (Index i = start; i < end; i += chunk_size) {
            Index chunk_end = std::min<Index>(end, i + chunk_size);
            futures.push_back(submit([i, chunk_end, &func]() {
                for (Index j = i; j < chunk_end; ++j) {
                    func(j);
                }
            }));
        }

        for (auto& fut : futures) {
            fut.wait();
        }
    }

    size_t size() const noexcept { return workers.size(); }

private:
    void worker_loop(size_t my_index, std::stop_token stop) {
        worker_index = static_cast<int>(my_index);
        size_t num_threads = queues.size();
        
        while (!stop.stop_requested()) {
            std::function<void()> task;
            
            // 1. Try popping from local queue (LIFO - excellent cache locality)
            if (queues[my_index]->pop(task)) {
                task();
                continue;
            }
            
            // 2. Work Stealing: try stealing from other queues (FIFO - steals oldest tasks)
            bool stolen = false;
            for (size_t offset = 1; offset < num_threads; ++offset) {
                size_t target = (my_index + offset) % num_threads;
                if (queues[target]->steal(task)) {
                    stolen = true;
                    break;
                }
            }
            
            if (stolen) {
                task();
                continue;
            }
            
            // 3. No tasks available -> park the thread until notified
            {
                std::unique_lock<std::mutex> lock(global_mutex);
                cv.wait(lock, stop, [this, num_threads] {
                    // Wake up if there is work in any queue
                    for (size_t i = 0; i < num_threads; ++i) {
                        if (!queues[i]->empty()) return true;
                    }
                    return false;
                });
            }
        }
    }

    std::vector<std::jthread> workers;
    std::vector<std::unique_ptr<WorkStealingQueue>> queues;
    
    std::mutex global_mutex;
    std::condition_variable_any cv;
};

} // namespace kairos
