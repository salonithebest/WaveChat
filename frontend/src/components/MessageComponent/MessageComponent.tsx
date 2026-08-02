import { useState, useRef, useEffect } from "react";
import dayjs from "dayjs";
import type { Message } from "../../types";
import type { Socket } from "socket.io-client";

interface MessageComponentProps {
  item: Message;
  isLeft: boolean; // true = their message (left-aligned), false = mine (right-aligned)
  socket: Socket;
}

const MessageComponent = ({ item, isLeft, socket }: MessageComponentProps) => {
  const [selected, setSelected] = useState(false);
  const [deleteMenuOpen, setDeleteMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState(item.text);
  const [copied, setCopied] = useState(false);

  // Local optimistic copies so the UI updates instantly without
  // waiting on a parent re-render / global socket listener
  const [text, setText] = useState(item.text);
  const [edited, setEdited] = useState(item.edited || false);
  const [deletedForEveryone, setDeletedForEveryone] = useState(item.deletedForEveryone || false);

  const wrapperRef = useRef<HTMLDivElement>(null);

  const isMine = !isLeft;
  const editWindowExpired = dayjs().diff(dayjs(item.createdAt), "minute") > 15;
  const deleteEveryoneExpired = dayjs().diff(dayjs(item.createdAt), "minute") > 60;

  // Close menus when clicking anywhere outside this bubble
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setSelected(false);
        setDeleteMenuOpen(false);
        if (editing) {
          setEditing(false);
          setDraftText(text);
        }
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [editing, text]);
  

  if (deletedForEveryone) {
    return (
      <div className={`w-full flex ${isLeft ? "justify-start" : "justify-end"} px-3 my-1`}>
        <div className="max-w-[75%] px-4 py-2.5 rounded-2xl bg-pink-50/70 border border-dashed border-pink-200 text-slate-400 italic text-sm flex items-center gap-2">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="4.9" y1="4.9" x2="19.1" y2="19.1" />
          </svg>
          This message was deleted
        </div>
      </div>
    );
  }

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
    setSelected(false);
  };

  const handleEditStart = () => {
    setEditing(true);
    setSelected(false);
    setDraftText(text);
  };

  const handleEditSave = () => {
    const newText = draftText.trim();
    if (!newText || newText === text) {
      setEditing(false);
      return;
    }
    socket.emit(
      "edit_message",
      { messageId: item._id, newText },
      (res: { status: string; error?: string }) => {
        if (res.status === "ok") {
          setText(newText);
          setEdited(true);
          setEditing(false);
        } else {
          alert(res.error || "Couldn't edit message");
          setEditing(false);
        }
      }
    );
  };

  const handleDelete = (mode: "me" | "everyone") => {
    socket.emit(
      "delete_message",
      { messageId: item._id, mode },
      (res: { status: string; error?: string }) => {
        if (res.status === "ok") {
          if (mode === "everyone") {
            setDeletedForEveryone(true);
          } else {
            setText("__deleted_for_me__"); // signal to hide below
          }
        } else {
          alert(res.error || "Couldn't delete message");
        }
        setDeleteMenuOpen(false);
        setSelected(false);
      }
    );
  };

  // "Delete for me" hides it entirely from this user's own view
  if (text === "__deleted_for_me__") return null;

  return (
    <div
      ref={wrapperRef}
      className={`w-full flex ${isLeft ? "justify-start" : "justify-end"} px-3 my-1`}
    >
      <div className="relative max-w-[75%]">
        {/* Action menu — only shows when this bubble is selected */}
        {selected && !editing && (
          <div
            className={`absolute -top-11 ${isLeft ? "left-0" : "right-0"}
              flex items-center gap-0.5 bg-white rounded-full shadow-lg shadow-violet-200/60
              border border-pink-100 px-1.5 py-1.5 z-20 animate-in fade-in zoom-in-95 duration-150`}
          >
            <button
              title="Copy"
              onClick={handleCopy}
              className="w-8 h-8 flex items-center justify-center rounded-full text-slate-500 hover:bg-pink-50 hover:text-violet-600 transition-colors"
            >
              {copied ? (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="9" y="9" width="13" height="13" rx="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
              )}
            </button>

            {isMine && !editWindowExpired && (
              <button
                title="Edit"
                onClick={handleEditStart}
                className="w-8 h-8 flex items-center justify-center rounded-full text-slate-500 hover:bg-pink-50 hover:text-violet-600 transition-colors"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
              </button>
            )}

            <div className="relative">
              <button
                title="Delete"
                onClick={() => setDeleteMenuOpen((v) => !v)}
                className="w-8 h-8 flex items-center justify-center rounded-full text-slate-500 hover:bg-red-50 hover:text-red-500 transition-colors"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
              </button>

              {deleteMenuOpen && (
                <div
                  className={`absolute top-10 ${isLeft ? "left-0" : "right-0"}
                    w-48 bg-white rounded-xl shadow-lg shadow-violet-200/60 border border-pink-100
                    py-1.5 z-30 overflow-hidden`}
                >
                  <button
                    onClick={() => handleDelete("me")}
                    className="w-full text-left px-4 py-2 text-sm text-slate-600 hover:bg-pink-50"
                  >
                    Delete for me
                  </button>
                  {isMine && !deleteEveryoneExpired && (
                    <button
                      onClick={() => handleDelete("everyone")}
                      className="w-full text-left px-4 py-2 text-sm text-red-500 hover:bg-red-50"
                    >
                      Delete for everyone
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* The bubble itself */}
        <div
          onClick={() => !editing && setSelected((v) => !v)}
          className={`px-4 py-2.5 rounded-2xl cursor-pointer select-none transition-all duration-150
            ${selected ? "ring-2 ring-violet-300 ring-offset-2" : ""}
            ${
              isMine
                ? "bg-gradient-to-br from-violet-500 to-pink-400 text-white rounded-br-md shadow-md shadow-violet-200/70"
                : "bg-white text-slate-700 rounded-bl-md shadow-sm shadow-pink-100/60 border border-pink-100"
            }`}
        >
          {isLeft && (
            <p className={`font-semibold text-xs mb-1 ${isMine ? "text-white/80" : "text-violet-500"}`}>
              {item.sender}
            </p>
          )}

          {editing ? (
            <div onClick={(e) => e.stopPropagation()}>
              <textarea
                autoFocus
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                rows={2}
                className="w-full bg-white/20 text-inherit placeholder-white/60 rounded-lg px-2 py-1.5 text-sm outline-none resize-none border border-white/30 focus:border-white/60"
              />
              <div className="flex justify-end gap-2 mt-1.5">
                <button
                  onClick={() => {
                    setEditing(false);
                    setDraftText(text);
                  }}
                  className={`text-xs px-2.5 py-1 rounded-full ${isMine ? "bg-white/20 hover:bg-white/30" : "bg-slate-100 hover:bg-slate-200 text-slate-600"}`}
                >
                  Cancel
                </button>
                <button
                  onClick={handleEditSave}
                  className={`text-xs px-2.5 py-1 rounded-full font-semibold ${isMine ? "bg-white text-violet-600 hover:bg-white/90" : "bg-violet-500 text-white hover:bg-violet-600"}`}
                >
                  Save
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{text}</p>
          )}

          {!editing && (
            <div className="flex justify-between items-center gap-3 mt-1.5">
              <p className={`text-[10px] flex items-center gap-1 ${isMine ? "text-white/70" : "text-slate-400"}`}>
                {edited && <span className="italic">edited ·</span>}
                {dayjs(item.createdAt).format("h:mm A")}
              </p>

              {isMine && (
                <span className="text-[11px]">
                  {item.status === "sent" && <span className="text-white/70">✓</span>}
                  {item.status === "delivered" && <span className="text-white/70">✓✓</span>}
                  {item.status === "seen" && <span className="text-cyan-100">✓✓</span>}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MessageComponent;
