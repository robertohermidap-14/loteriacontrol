import { Platform } from "react-native";

/** La numeración del billete: mono del sistema. */
export const mono = Platform.select({ ios: "Menlo", android: "monospace", default: "ui-monospace, Menlo, monospace" });
