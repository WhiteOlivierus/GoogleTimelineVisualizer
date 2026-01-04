import react from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { App } from "./app/app.tsx";

const root: Root = createRoot(document.getElementById("root") as HTMLElement);

root.render(
	<react.StrictMode>
		<App />
	</react.StrictMode>,
);
