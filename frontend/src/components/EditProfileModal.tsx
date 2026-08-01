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
    onSave({ username, bio, avatar });
    onClose();
  };

  return ( <div className="modal-overlay">
      <div className="edit-profile-modal"></div>
      </div>)

   