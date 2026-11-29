// The same three families the Ultrasense site uses (see app/layout.tsx).
// Styles reference them by literal name ('Inter', 'Merriweather', 'Geist Mono')
// so Studio can edit them.
import { loadFont as loadGeistMono } from "@remotion/google-fonts/GeistMono";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadMerriweather } from "@remotion/google-fonts/Merriweather";

loadInter("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] });
loadMerriweather("normal", { weights: ["700", "900"], subsets: ["latin"] });
loadGeistMono("normal", { weights: ["400", "500"], subsets: ["latin"] });
