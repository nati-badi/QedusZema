import { render } from "preact";
import "@fontsource/noto-sans-ethiopic/400.css";
import "@fontsource/noto-sans-ethiopic/600.css";
import "@fontsource/noto-sans-ethiopic/700.css";
import "./styles.css";
import { App } from "./App";

render(<App />, document.getElementById("app")!);
