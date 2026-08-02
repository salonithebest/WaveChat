export interface User {
  _id: string;
  username: string;
  isOnline?: boolean;
  lastSeen?: string;
}

export interface Reaction {
  user: string;
  emoji: string;
}

export interface Message {
  _id: string;
  chatId: string;
  sender: string;
  recipient: string;
  text: string;
  status: "sent" | "delivered" | "seen";
  edited?: boolean;
  editedAt?: string;
  deletedForEveryone?: boolean;
  createdAt: string;
  reactions?: Reaction[];
}

export interface AuthUser {
  id: string;
  username: string;
}