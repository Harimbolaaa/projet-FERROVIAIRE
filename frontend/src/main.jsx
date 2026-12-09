import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

document.documentElement.lang = "fr";
document.documentElement.setAttribute("translate", "no");
document.documentElement.classList.add("notranslate");

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);