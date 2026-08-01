import dayjs from "dayjs";
import type { Message } from "../../types";

interface MessageComponentProps {
  item: Message;
  isLeft: boolean;
}

const MessageComponent = ({ item, isLeft }: MessageComponentProps) => {
  return (
    <div
      className={`w-1/2 p-2 m-2 rounded-md inline-block ${
        isLeft
          ? "float-left bg-green-400"
          : "float-right bg-lime-400"
      }`}
    >
      <p className="text-slate-700 font-semibold text-sm mb-1">
        {item.sender}
      </p>

      <p>{item.text}</p>

      <div className="flex justify-between items-center mt-2">
        <p className="text-xs text-slate-500">
          {dayjs(item.createdAt).format("h:mm A")}
        </p>

        <span className="text-xs text-slate-600">
          {item.status === "sent" && "✓"}
          {item.status === "delivered" && "✓✓"}
          {item.status === "seen" && (
            <span className="text-blue-600">✓✓</span>
          )}
        </span>
      </div>
    </div>
  );
};

export default MessageComponent;