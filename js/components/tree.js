/* tree.js — SVG/CSS Christmas tree hero illustration */

export function treeHTML() {
  return `<div class="tree-hero" aria-hidden="true">
  <svg viewBox="0 0 220 300" class="tree-svg" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="treeGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#2d7a4f"/>
        <stop offset="100%" stop-color="#1a5c36"/>
      </linearGradient>
      <linearGradient id="treeGrad2" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#256b43"/>
        <stop offset="100%" stop-color="#174e2e"/>
      </linearGradient>
      <linearGradient id="trunkGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#8B5E3C"/>
        <stop offset="100%" stop-color="#6B4226"/>
      </linearGradient>
      <radialGradient id="starGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="var(--gold)" stop-opacity=".4"/>
        <stop offset="100%" stop-color="var(--gold)" stop-opacity="0"/>
      </radialGradient>
    </defs>

    <!-- Star glow -->
    <circle cx="110" cy="30" r="30" fill="url(#starGlow)" class="tree-star"/>
    <!-- Star -->
    <polygon class="tree-star" points="110,6 115,22 132,22 118,32 123,48 110,38 97,48 102,32 88,22 105,22" fill="var(--gold)"/>

    <!-- Top tier (shadow + fill) -->
    <polygon points="110,38 70,105 150,105" fill="#174e2e" opacity=".3" transform="translate(2,3)"/>
    <polygon points="110,38 70,105 150,105" fill="url(#treeGrad)"/>
    <!-- Snow on tips -->
    <polyline points="70,105 110,38 115,46" fill="none" stroke="#fff" stroke-width="2" opacity=".25"/>

    <!-- Middle tier -->
    <polygon points="110,72 50,155 170,155" fill="#174e2e" opacity=".3" transform="translate(2,3)"/>
    <polygon points="110,72 50,155 170,155" fill="url(#treeGrad)"/>
    <polyline points="50,155 110,72 116,82" fill="none" stroke="#fff" stroke-width="2" opacity=".2"/>

    <!-- Bottom tier -->
    <polygon points="110,115 30,215 190,215" fill="#174e2e" opacity=".3" transform="translate(2,3)"/>
    <polygon points="110,115 30,215 190,215" fill="url(#treeGrad2)"/>
    <polyline points="30,215 110,115 117,127" fill="none" stroke="#fff" stroke-width="2" opacity=".18"/>

    <!-- Garland / tinsel lines -->
    <path d="M80,88 Q110,98 135,88" fill="none" stroke="var(--gold)" stroke-width="1.5" opacity=".5"/>
    <path d="M60,138 Q110,152 155,138" fill="none" stroke="var(--gold)" stroke-width="1.5" opacity=".45"/>
    <path d="M42,195 Q110,212 175,195" fill="none" stroke="var(--gold)" stroke-width="1.5" opacity=".4"/>

    <!-- Trunk -->
    <rect x="97" y="215" width="26" height="32" rx="3" fill="url(#trunkGrad)"/>
    <!-- Pot / base -->
    <rect x="85" y="244" width="50" height="12" rx="5" fill="#5c3a1e"/>
    <rect x="88" y="241" width="44" height="6" rx="3" fill="#7a4f2e"/>

    <!-- Ornaments — red baubles -->
    <circle class="ornament o1" cx="100" cy="88" r="5" fill="var(--crimson)"/>
    <circle class="ornament o1" cx="100" cy="88" r="2.5" fill="var(--crimson-dark)" opacity=".4"/>
    <circle class="ornament o3" cx="125" cy="92" r="4" fill="var(--crimson)"/>

    <circle class="ornament o4" cx="80"  cy="140" r="5" fill="var(--crimson)"/>
    <circle class="ornament o4" cx="80"  cy="140" r="2.5" fill="var(--crimson-dark)" opacity=".4"/>
    <circle class="ornament o6" cx="140" cy="135" r="4.5" fill="var(--crimson)"/>
    <circle class="ornament o5" cx="108" cy="148" r="4" fill="var(--crimson)"/>

    <circle class="ornament o7" cx="60"  cy="195" r="5" fill="var(--crimson)"/>
    <circle class="ornament o7" cx="60"  cy="195" r="2.5" fill="var(--crimson-dark)" opacity=".4"/>
    <circle class="ornament o9" cx="155" cy="192" r="4.5" fill="var(--crimson)"/>
    <circle class="ornament o8" cx="110" cy="200" r="5" fill="var(--crimson)"/>
    <circle class="ornament o8" cx="110" cy="200" r="2.5" fill="var(--crimson-dark)" opacity=".4"/>

    <!-- Gold ornaments (twinkling lights) -->
    <circle class="ornament o2"  cx="115" cy="82"  r="3" fill="var(--gold)"/>
    <circle class="ornament o10" cx="92"  cy="145" r="3" fill="var(--gold)"/>
    <circle class="ornament o3"  cx="128" cy="145" r="3" fill="var(--gold)"/>
    <circle class="ornament o6"  cx="75"  cy="188" r="3" fill="var(--gold)"/>
    <circle class="ornament o9"  cx="135" cy="200" r="3" fill="var(--gold)"/>
    <circle class="ornament o2"  cx="90"  cy="202" r="2.5" fill="var(--gold)"/>

    <!-- White fairy lights -->
    <circle class="ornament o5"  cx="105" cy="70"  r="2" fill="#fff" opacity=".9"/>
    <circle class="ornament o7"  cx="68"  cy="148" r="2" fill="#fff" opacity=".9"/>
    <circle class="ornament o1"  cx="145" cy="150" r="2" fill="#fff" opacity=".9"/>
    <circle class="ornament o10" cx="45"  cy="205" r="2" fill="#fff" opacity=".9"/>
    <circle class="ornament o4"  cx="170" cy="205" r="2" fill="#fff" opacity=".9"/>
    <circle class="ornament o8"  cx="130" cy="210" r="2" fill="#fff" opacity=".9"/>

    <!-- Presents under tree -->
    <rect x="45" y="232" width="22" height="18" rx="3" fill="var(--crimson)"/>
    <rect x="45" y="239" width="22" height="3" fill="var(--gold)" opacity=".8"/>
    <rect x="54" y="232" width="3" height="18" fill="var(--gold)" opacity=".8"/>

    <rect x="152" y="235" width="20" height="15" rx="3" fill="var(--gold-dark)"/>
    <rect x="152" y="241" width="20" height="2.5" fill="#fff" opacity=".6"/>
    <rect x="160" y="235" width="2.5" height="15" fill="#fff" opacity=".6"/>

    <rect x="70" y="238" width="16" height="12" rx="2" fill="#2e7d5b"/>
    <rect x="70" y="243" width="16" height="2" fill="var(--gold)" opacity=".7"/>
    <rect x="77" y="238" width="2" height="12" fill="var(--gold)" opacity=".7"/>
  </svg>
</div>`;
}