import { createRoot } from "react-dom/client";
import "./index.css";
import "./styles/global.css";

import App from "./App.tsx";
import { ToastContainer } from "react-toastify";

createRoot(document.getElementById("root")!).render(
  <>
    <ToastContainer
      position="top-center"
      autoClose={2000}
      hideProgressBar
      newestOnTop={false}
      closeOnClick
      rtl={false}
      pauseOnHover = {false}
      theme="light"
      limit={1}
    />
    <App />
    </>
);
