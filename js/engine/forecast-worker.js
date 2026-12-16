import { advice } from "./engineer.js";
self.onmessage = ({ data }) => self.postMessage(advice(data));
