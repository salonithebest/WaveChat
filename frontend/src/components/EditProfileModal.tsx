import React, { useState } from "react";

interface User {
  username: string;
  bio?: string;
  avatar?: string;
}

interface EditProfileModalProps {
  user: User;
  onClose: () => void;
  onSave: (data: User) => void;
}

const EditProfileModal: React.FC<EditProfileModalProps> = ({
  user,
  onClose,
  onSave,
}) => {
  const [username, setUsername] = useState(user.username);
  const [bio, setBio] = useState(user.bio || "");
  const [avatar, setAvatar] = useState(user.avatar || "");

  const handleSubmit = () => {
    onSave({
      username,
      bio,
      avatar,
    });

    onClose();
  };

  return (
    <div className="modal-overlay">
      <div className="edit-profile-modal">
        <h2>Edit Profile</h2>

        <label>Username</label>
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />

        <label>Bio</label>
        <textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
        />

        <label>Avatar URL</label>
        <input
          type="text"
          value={avatar}
          onChange={(e) => setAvatar(e.target.value)}
        />

        <div className="modal-buttons">
          <button onClick={onClose}>Cancel</button>
          <button onClick={handleSubmit}>Save</button>
        </div>
      </div>
    </div>
  );
};

export default EditProfileModal;