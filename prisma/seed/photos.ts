// Условные иллюстрации вместо настоящих фото: в демо-данных нет чужих снимков и персональных данных.
const frame = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900">
<defs><radialGradient id="light" cx="45%" cy="40%" r="75%"><stop offset="0" stop-color="#6d737c"/><stop offset="1" stop-color="#23262b"/></radialGradient></defs>
<rect width="1200" height="900" fill="url(#light)"/>${body}</svg>`;

const marker = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#ff4d3d" stroke-width="14"/>`;
const ring = (cx: number, cy: number, n: number, radius: number, r: number, fill: string) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return `<circle cx="${cx + Math.cos(a) * radius}" cy="${cy + Math.sin(a) * radius}" r="${r}" fill="${fill}"/>`;
  }).join("");

export const DEMO_PHOTOS = {
  brake: frame(`<circle cx="560" cy="460" r="330" fill="#b9bec4"/><circle cx="560" cy="460" r="255" fill="none" stroke="#959ba2" stroke-width="60"/>
    <circle cx="560" cy="460" r="130" fill="#70757c"/>${ring(560, 460, 5, 80, 22, "#2f3237")}${ring(560, 460, 24, 290, 11, "#6a7078")}
    <path d="M760 190 q190 90 190 270 q0 180 -190 270 l-60 -90 q100 -60 100 -180 q0 -120 -100 -180z" fill="#a3261d"/>
    <path d="M722 300 q75 60 75 160 q0 100 -75 160" fill="none" stroke="#3a2a22" stroke-width="24"/>${marker(770, 460, 120)}`),
  tire: frame(`<rect x="250" y="40" width="700" height="820" rx="150" fill="#17181a"/>
    ${[330, 450, 600, 750, 870].map((x) => `<rect x="${x - 14}" y="40" width="28" height="820" fill="#050506"/>`).join("")}
    ${Array.from({ length: 11 }, (_, i) => `<path d="M270 ${90 + i * 72} l90 34 M930 ${90 + i * 72} l-90 34" stroke="#3b3d42" stroke-width="18"/>`).join("")}
    <ellipse cx="600" cy="460" rx="130" ry="300" fill="#4a4c51" opacity=".75"/>${marker(600, 460, 190)}`),
  leak: frame(`<rect x="160" y="120" width="880" height="330" rx="50" fill="#8d9299"/><rect x="250" y="450" width="700" height="140" rx="30" fill="#777c83"/>
    ${ring(600, 520, 8, 290, 18, "#3c4046")}<circle cx="520" cy="590" r="40" fill="#34373c"/>
    <path d="M520 590 q-90 40 -100 130 q0 90 110 90 q150 0 130 -100 q-20 -60 -90 -70z" fill="#201408"/>
    <path d="M495 790 q-30 60 5 75 q35 -15 -5 -75z" fill="#2c1b0a"/>${marker(525, 660, 170)}`),
  shock: frame(`<rect x="540" y="60" width="120" height="330" rx="20" fill="#c3c8ce"/><rect x="480" y="360" width="240" height="470" rx="40" fill="#3f444b"/>
    ${Array.from({ length: 7 }, (_, i) => `<path d="M420 ${130 + i * 72} q180 -50 360 20" fill="none" stroke="#2760a8" stroke-width="34" stroke-linecap="round"/>`).join("")}
    <path d="M500 640 q70 30 60 150 M660 620 q-20 80 20 170" fill="none" stroke="#1b1208" stroke-width="44" stroke-linecap="round" opacity=".85"/>${marker(600, 700, 160)}`),
  battery: frame(`<rect x="220" y="300" width="760" height="470" rx="30" fill="#2d3138"/><rect x="220" y="300" width="760" height="110" fill="#454a52"/>
    <rect x="330" y="220" width="110" height="100" rx="14" fill="#b7bcc3"/><rect x="760" y="220" width="110" height="100" rx="14" fill="#b7bcc3"/>
    ${ring(385, 250, 14, 62, 26, "#cfe8d6")}${ring(400, 290, 9, 40, 20, "#9fd0ae")}
    <rect x="330" y="520" width="540" height="130" rx="14" fill="#e3c24a"/>${marker(390, 255, 130)}`),
};
export type DemoPhoto = keyof typeof DEMO_PHOTOS;
