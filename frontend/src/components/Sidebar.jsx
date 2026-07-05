export default function Sidebar({ activeView, setActiveView }) {
  const menuItems = [
    "Dashboard",
    "Sections",
    "Subjects",
    "Faculty",
    "Rooms",
    "Preferences",
  ];

  return (
    <aside className="sidebar-container">
      <div className="logo-area">
        K<span className="logo-accent">AI</span>ROS
      </div>

      <nav>
        <ul className="nav-list">
          {menuItems.map((item) => (
            <li
              key={item}
              className={`nav-item ${activeView === item ? "active" : ""}`}
              onClick={() => setActiveView(item)}
            >
              {item}
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
