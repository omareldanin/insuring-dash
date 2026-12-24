/** Returns the QR module matrix (true = dark) for the given text, UTF-8 byte mode. */
export function qrMatrix(text: string, level?: "L" | "M" | "Q" | "H"): boolean[][];
