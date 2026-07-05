// src/components/Modal.jsx

export default function Modal({ isOpen, onClose, title, children }) {
  // If the modal isn't open, don't draw anything on the screen
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      {/* stopPropagation prevents the modal from closing if you click inside the white card */}
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{title}</h3>
          <button
            style={{
              background: "none",
              border: "none",
              fontSize: "1.25rem",
              cursor: "pointer",
            }}
            onClick={onClose}
          >
            ✕
          </button>
        </div>
        <div className="modal-body">
          {children} {}
        </div>
      </div>
    </div>
  );
}
