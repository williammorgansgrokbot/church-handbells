// One octave of English handbells, C4–C5. Colors stay with the pitch
// in every song so ringers can learn "their" color.

export const BELLS = [
  { id: "C4", name: "C4", freq: 261.6256, color: "#E5484D", text: "#fff8f7" },
  { id: "D4", name: "D4", freq: 293.6648, color: "#E36F12", text: "#1c1208" },
  { id: "E4", name: "E4", freq: 329.6276, color: "#F0C429", text: "#1c1404" },
  { id: "F4", name: "F4", freq: 349.2282, color: "#2F9D57", text: "#f4fff7" },
  { id: "G4", name: "G4", freq: 391.9954, color: "#2C7DD6", text: "#f5f9ff" },
  { id: "A4", name: "A4", freq: 440.0, color: "#7A45B5", text: "#fbf7ff" },
  { id: "B4", name: "B4", freq: 493.8833, color: "#D23B78", text: "#fff7fa" },
  { id: "C5", name: "C5", freq: 523.2511, color: "#8E1B2C", text: "#fff7f7", high: true },
];

export const BELL_BY_ID = Object.fromEntries(BELLS.map((b) => [b.id, b]));

export function bellIndex(id) {
  return BELLS.findIndex((b) => b.id === id);
}
