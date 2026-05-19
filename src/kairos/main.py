from fastapi import FastAPI
from kairos import solve_timetable_sample

app = FastAPI(title="AI-Optimized Class Scheduling API")

@app.get("/")
def read_root():
    return {
        "status": "online",
        "message": "AI-Optimized Class Scheduling API active"
    }

@app.post("/solve")
def run_optimization(generations: int = 100):
    # Invoke the high-performance C++ algorithmic core via FFI
    result = solve_timetable_sample(generations)
    return {
        "status": "completed",
        "engine": "C++ Algorithmic Core",
        "result": result
    }
