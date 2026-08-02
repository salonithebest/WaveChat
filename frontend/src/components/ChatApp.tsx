import { useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import { createSocket } from "../socket";
import { fetchMessages, fetchUsers } from "../api";
import type { AuthUser, Message, User } from "../types";
import Mascot from "./Mascot";

interface Props {
  token: string;
  authUser: AuthUser;
  onLogout: () => void;
}

function initials(name: string) {
  return name.slice(0, 2).toUpperCase();
}

function Avatar({ name, online }: { name: string; online: boolean }) {
  return (
    <div className="avatar-wrap">
      <div className={`avatar-ring ${online ? "online" : ""}`}>
        <div className="avatar-core">{initials(name)}</div>
      </div>
      {online && <div className="online-dot" />}
    </div>
  );
}

function Tick({ status }: { status: Message["status"] }) {
  if (status === "sent") return <span>✓</span>;
  if (status === "delivered") return <span>✓✓</span>;
  return <span className="tick-seen">✓✓</span>;
}

function TypingBubble() {
  return (
    <div className="typing-row">
      <div className="typing-bubble">
        <span></span><span></span><span></span>
      </div>
    </div>
  );
}

const QUICK_REACTIONS = ["❤️", "😂", "👍", "😮", "😢", "👌"];

function groupReactions(reactions: Message["reactions"], myId: string) {
  const map = new Map<string, { count: number; mine: boolean }>();
  (reactions || []).forEach((r) => {
    const entry = map.get(r.emoji) || { count: 0, mine: false };
    entry.count += 1;
    if (r.user === myId) entry.mine = true;
    map.set(r.emoji, entry);
  });
  return Array.from(map.entries()).map(([emoji, v]) => ({ emoji, ...v }));
}

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function ProfileMenu({
  user,
  onLogout,
}: {
  user: AuthUser;
  onLogout: () => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="profile-menu">
      <button
        className="profile-avatar-btn"
        onClick={() => setOpen((prev) => !prev)}
        type="button"
      >
        <div className="avatar-circle">
          {user.username
            .split(" ")
            .map((word) => word[0])
            .join("")
            .slice(0, 2)
            .toUpperCase()}
        </div>
      </button>

      {open && (
        <div className="profile-dropdown">
          <div className="profile-dropdown-header">
            <div className="avatar-circle-lg">
              {user.username.charAt(0).toUpperCase()}
            </div>

            <div>
              <p className="profile-name">{user.username}</p>
              <p className="profile-status">Online</p>
            </div>
          </div>

          <button className="dropdown-item">Edit Profile</button>

          <button className="dropdown-item">Settings</button>

          <button className="dropdown-item danger" onClick={onLogout}>
            Logout
          </button>
        </div>
      )}
    </div>
  );
}

export default function ChatApp({ token, authUser, onLogout }: Props) {
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<User | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [onlineIds, setOnlineIds] = useState<Set<string>>(new Set());
  const [unread, setUnread] = useState<Record<string, number>>({});
  const [typingFrom, setTypingFrom] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [mobileShowChat, setMobileShowChat] = useState(false);

  // Selected message
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);

  // Editing
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  // Delete popup
  const [deleteMenuOpen, setDeleteMenuOpen] = useState(false);

  // Long press timer
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const typingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedRef = useRef<User | null>(null);
  selectedRef.current = selected;

  // ---- initial setup: socket + user list ----
  useEffect(() => {
    fetchUsers(token)
      .then((list) => {
        setUsers(list);
        setOnlineIds(new Set(list.filter((u) => u.isOnline).map((u) => u._id)));
      })
      .catch(console.error);

    const socket = createSocket(token);
    socketRef.current = socket;

    socket.on("user_online", ({ userId }: { userId: string }) => {
      setOnlineIds((prev) => new Set(prev).add(userId));
    });

    socket.on("user_offline", ({ userId }: { userId: string }) => {
      setOnlineIds((prev) => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
    });

    socket.on("receive_message", (msg: Message) => {
      const current = selectedRef.current;
      if (current && msg.sender === current._id) {
        setMessages((prev) => [...prev, msg]);
        socket.emit("message_seen", { chatWith: current._id });
        scrollToBottom();
      } else {
        setUnread((prev) => ({ ...prev, [msg.sender]: (prev[msg.sender] || 0) + 1 }));
      }
    });

    socket.on(
      "message_status_update",
      ({
        messageId,
        status,
        chatId,
      }: {
        messageId?: string;
        status: Message["status"];
        chatId?: string;
      }) => {
        setMessages((prev) =>
          prev.map((m) => {
            if (messageId && m._id === messageId) return { ...m, status };
            if (chatId && m.chatId === chatId && m.sender === authUser.id) {
              return { ...m, status: "seen" };
            }
            return m;
          })
        );
      }
    );

    socket.on("typing", ({ from }: { from: string }) => {
      if (selectedRef.current && from === selectedRef.current._id) {
        setTypingFrom(from);
      }
    });

    socket.on("stop_typing", ({ from }: { from: string }) => {
      if (selectedRef.current && from === selectedRef.current._id) {
        setTypingFrom(null);
      }
    });

    socket.on(
      "reaction_update",
      ({
        messageId,
        reactions,
      }: {
        messageId: string;
        reactions: Message["reactions"];
      }) => {
        setMessages((prev) =>
          prev.map((m) => (m._id === messageId ? { ...m, reactions } : m))
        );
      }
    );

    socket.on(
      "message_edited",
      ({
        messageId,
        text,
        edited,
        editedAt,
      }) => {
        setMessages((prev) =>
          prev.map((m) =>
            m._id === messageId
              ? {
                  ...m,
                  text,
                  edited,
                  editedAt,
                }
              : m
          )
        );
      }
    );

    socket.on(
      "message_deleted",
      ({
        messageId,
      }) => {
        setMessages((prev) =>
          prev.map((m) =>
            m._id === messageId
              ? {
                  ...m,
                  text: "This message was deleted",
                  deletedForEveryone: true,
                }
              : m
          )
        );
      }
    );

    return () => {
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    const closeMenu = () => {
      setSelectedMessageId(null);
      setDeleteMenuOpen(false);
    };

    window.addEventListener("click", closeMenu);

    return () => window.removeEventListener("click", closeMenu);
  }, []);

  function scrollToBottom() {
    requestAnimationFrame(() => {
      if (messagesRef.current) {
        messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
      }
    });
  }

  async function openChat(user: User) {
    setSelected(user);
    setMobileShowChat(true);
    setMessages([]);
    setPage(1);
    setTypingFrom(null);
    setUnread((prev) => ({ ...prev, [user._id]: 0 }));

    const data = await fetchMessages(token, user._id, 1, 50);
    setMessages(data.messages);
    setHasMore(data.hasMore);
    scrollToBottom();
    socketRef.current?.emit("message_seen", { chatWith: user._id });
  }

  async function loadMore() {
    if (!selected || loadingMore || !hasMore) return;
    setLoadingMore(true);
    const container = messagesRef.current;
    const prevHeight = container?.scrollHeight || 0;

    const nextPage = page + 1;
    const data = await fetchMessages(token, selected._id, nextPage, 50);
    setMessages((prev) => [...data.messages, ...prev]);
    setPage(nextPage);
    setHasMore(data.hasMore);
    setLoadingMore(false);

    requestAnimationFrame(() => {
      if (container) {
        container.scrollTop = container.scrollHeight - prevHeight;
      }
    });
  }

  function handleScroll() {
    if (messagesRef.current && messagesRef.current.scrollTop < 60) {
      loadMore();
    }
  }

  function handleDraftChange(value: string) {
    setDraft(value);
    if (!selected) return;
    socketRef.current?.emit("typing", { to: selected._id });
    if (typingTimeout.current) clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => {
      socketRef.current?.emit("stop_typing", { to: selected._id });
    }, 1200);
  }

  function sendMessage() {
    if (!draft.trim() || !selected) return;
    const text = draft.trim();
    setDraft("");
    socketRef.current?.emit("stop_typing", { to: selected._id });

    socketRef.current?.emit(
      "private_message",
      { to: selected._id, text },
      (ack: { status: string; message?: Message }) => {
        if (ack.status === "ok" && ack.message) {
          setMessages((prev) => [...prev, ack.message as Message]);
          scrollToBottom();
        }
      }
    );
  }

  function sendReaction(messageId: string, emoji: string) {
    socketRef.current?.emit("react_message", { messageId, emoji });
  }

  function copyMessage(text: string) {
    navigator.clipboard.writeText(text);
    setSelectedMessageId(null);
  }

  function startEditing(message: Message) {
    setEditingMessageId(message._id);
    setEditText(message.text);
    setSelectedMessageId(null);
  }

  function cancelEditing() {
    setEditingMessageId(null);
    setEditText("");
  }

  function saveEdit(messageId: string) {
    if (!editText.trim()) return;

    socketRef.current?.emit(
      "edit_message",
      {
        messageId,
        newText: editText.trim(),
      },
      (ack: { status: string }) => {
        if (ack.status === "ok") {
          setEditingMessageId(null);
        }
      }
    );
  }

  function deleteMessage(messageId: string, mode: "me" | "everyone") {
    socketRef.current?.emit(
      "delete_message",
      {
        messageId,
        mode,
      },
      () => {
        setDeleteMenuOpen(false);
        setSelectedMessageId(null);
      }
    );
  }

  // ---- long-press support (mobile) ----
  function startLongPress(messageId: string) {
    longPressTimer.current = setTimeout(() => {
      setSelectedMessageId(messageId);
    }, 500);
  }

  function cancelLongPress() {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }

  const filteredUsers = users.filter((u) =>
    u.username.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileShowChat ? "hide-mobile" : ""}`}>
        <div className="sidebar-header">
          <div className="sidebar-title">
            <h2 className="sidebar-heading">Chats</h2>
            <ProfileMenu user={authUser} onLogout={onLogout} />
          </div>
          <input
            className="search-input"
            placeholder="Search people..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="user-list">
          {filteredUsers.length === 0 && (
            <div className="empty-users">No one here yet. Invite a friend to register!</div>
          )}
          {filteredUsers.map((u) => (
            <div
              key={u._id}
              className={`user-item ${selected?._id === u._id ? "selected" : ""}`}
              onClick={() => openChat(u)}
            >
              <Avatar name={u.username} online={onlineIds.has(u._id)} />
              <div>
                <div className="user-item-name">{u.username}</div>
                <div className="user-item-sub">
                  {onlineIds.has(u._id) ? "online" : "offline"}
                </div>
              </div>
              {!!unread[u._id] && <div className="unread-badge">{unread[u._id]}</div>}
            </div>
          ))}
        </div>
      </aside>

      <section className={`chat-panel ${!mobileShowChat ? "hide-mobile" : ""}`}>
        {!selected ? (
          <div className="chat-empty">
            <div className="chat-empty-emoji">👋</div>
            <div>Pick someone from the list to start chatting</div>
            <Mascot />
          </div>
        ) : (
          <>
            <div className="chat-header">
              <button className="back-btn" onClick={() => setMobileShowChat(false)}>←</button>
              <Avatar name={selected.username} online={onlineIds.has(selected._id)} />
              <div>
                <div className="chat-header-name">{selected.username}</div>
                <div className={`chat-header-status ${onlineIds.has(selected._id) ? "" : "offline"}`}>
                  {onlineIds.has(selected._id) ? "online" : "offline"}
                </div>
              </div>
            </div>

            <div className="messages-list" ref={messagesRef} onScroll={handleScroll}>
              {loadingMore && <div className="load-more-row">loading earlier messages...</div>}
              {messages.map((m) => {
                const isMine = m.sender === authUser.id;
                const isSelected = selectedMessageId === m._id;
                const isEditing = editingMessageId === m._id;

                return (
                  <div key={m._id} className={`message-row ${isMine ? "mine" : "theirs"}`}>
                    <div className={`bubble-col ${isMine ? "mine" : "theirs"}`}>
                      {isSelected && (
                        <div className={`message-actions ${isMine ? "right" : "left"}`}>
                          <button onClick={() => copyMessage(m.text)}>📋 Copy</button>

                          {isMine && (
                            <button onClick={() => startEditing(m)}>✏ Edit</button>
                          )}

                          <button onClick={() => setDeleteMenuOpen(!deleteMenuOpen)}>
                            🗑 Delete
                          </button>

                          {deleteMenuOpen && (
                            <div className="delete-popup">
                              <button onClick={() => deleteMessage(m._id, "me")}>
                                Delete for me
                              </button>

                              {isMine && (
                                <button onClick={() => deleteMessage(m._id, "everyone")}>
                                  Delete for everyone
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      <div
                        className={`bubble ${isMine ? "mine" : "theirs"} ${isSelected ? "selected" : ""}`}
                        onClick={() => setSelectedMessageId(isSelected ? null : m._id)}
                        onTouchStart={() => startLongPress(m._id)}
                        onTouchEnd={cancelLongPress}
                        onTouchMove={cancelLongPress}
                      >
                        {isEditing ? (
                          <>
                            <textarea
                              className="edit-box"
                              value={editText}
                              onChange={(e) => setEditText(e.target.value)}
                            />

                            <div className="edit-buttons">
                              <button onClick={cancelEditing}>Cancel</button>
                              <button onClick={() => saveEdit(m._id)}>Save</button>
                            </div>
                          </>
                        ) : (
                          <>{m.deletedForEveryone ? <i>This message was deleted</i> : m.text}</>
                        )}
                      </div>

                      {!m.deletedForEveryone && !isEditing && (
                        <div className="reaction-bar">
                          {QUICK_REACTIONS.map((emoji) => (
                            <button
                              key={emoji}
                              className="reaction-option"
                              type="button"
                              onClick={() => sendReaction(m._id, emoji)}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      )}

                      {!!m.reactions?.length && (
                        <div className="reaction-pills">
                          {groupReactions(m.reactions, authUser.id).map((r) => (
                            <button
                              key={r.emoji}
                              className={`reaction-pill ${r.mine ? "mine" : ""}`}
                              onClick={() => sendReaction(m._id, r.emoji)}
                            >
                              {r.emoji}
                              {r.count > 1 && ` ${r.count}`}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="bubble-meta">
                        {formatTime(m.createdAt)}
                        {m.edited && <span className="edited-label">edited</span>}
                        {isMine && <Tick status={m.status} />}
                      </div>
                    </div>
                  </div>
                );
              })}
              {typingFrom && <TypingBubble />}
            </div>

            <div className="composer">
              <input
                className="composer-input"
                placeholder="Type a message..."
                value={draft}
                onChange={(e) => handleDraftChange(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") sendMessage(); }}
              />
              <button className="send-btn" onClick={sendMessage} disabled={!draft.trim()}>
                ➤
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
