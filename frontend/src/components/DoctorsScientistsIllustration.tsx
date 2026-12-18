export default function DoctorsScientistsIllustration() {
  return (
    <div className="relative w-full max-w-[490px] mx-auto flex items-center justify-center select-none pointer-events-none">
      <svg
        viewBox="0 0 460 400"
        className="w-full h-auto overflow-visible"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Animated clinical doctors and blood bank scientists illustration"
      >
        <defs>
          {/* Warm dusty blush/rose blob matching HemoRelay app layer */}
          <linearGradient id="blobRose" x1="90" y1="55" x2="365" y2="355" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#EAD4CE" />
            <stop offset="55%" stopColor="#E3C4BC" />
            <stop offset="100%" stopColor="#D9B6AD" />
          </linearGradient>
        </defs>

        {/* Organic Oval Backdrop Blob */}
        <path
          d="M235 64 C338 56, 412 128, 404 218 C396 308, 314 366, 210 364 C106 362, 54 294, 62 204 C70 114, 132 72, 235 64 Z"
          fill="url(#blobRose)"
          opacity="0.88"
        />

        {/* ── BACKGROUND RIGHT CHARACTER: SCIENTIST WITH GLASSES & CLIPBOARD ── */}
        <g className="animate-char-breathe-alt">
          {/* Wavy shoulder-length hair (back fill match + outline) */}
          <path
            d="M244 88 C236 62, 256 42, 286 44 C314 46, 336 64, 336 92 C336 108, 350 118, 344 134 C338 148, 316 146, 308 136 C296 144, 276 144, 266 134 C252 142, 234 136, 234 120 C234 106, 246 98, 244 88 Z"
            fill="#EAD4CE"
            stroke="#1C1C1C"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Face & Neck */}
          <path
            d="M262 84 C260 108, 272 126, 288 126 C302 126, 310 108, 308 86"
            fill="#EAD4CE"
            stroke="#1C1C1C"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          {/* Hair part */}
          <path
            d="M262 84 C272 80, 278 72, 280 64 C286 76, 298 84, 312 86"
            stroke="#1C1C1C"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Round Glasses */}
          <circle cx="270" cy="96" r="12" stroke="#1C1C1C" strokeWidth="2.1" />
          <circle cx="297" cy="96" r="12" stroke="#1C1C1C" strokeWidth="2.1" />
          <path d="M282 96 L285 96" stroke="#1C1C1C" strokeWidth="2.1" strokeLinecap="round" />

          {/* Happy closed-arc eyes & smile */}
          <path d="M265 94 C267 90, 272 90, 274 94" stroke="#1C1C1C" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M292 94 C294 90, 299 90, 301 94" stroke="#1C1C1C" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M282 111 C285 114, 289 113, 291 110" stroke="#1C1C1C" strokeWidth="2.1" strokeLinecap="round" />

          {/* Lab Coat & Collar */}
          <path
            d="M276 125 L276 138 M298 124 L298 138"
            stroke="#1C1C1C"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M266 138 L276 154 L286 142 L296 154 L306 138"
            stroke="#1C1C1C"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Coat shoulders & torso */}
          <path
            d="M236 184 C240 156, 254 140, 272 138"
            stroke="#1C1C1C"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <path
            d="M302 138 C328 142, 344 166, 348 214 L348 266"
            stroke="#1C1C1C"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          {/* Coat lapels */}
          <path d="M262 142 L262 292" stroke="#1C1C1C" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M312 144 L312 184" stroke="#1C1C1C" strokeWidth="2.2" strokeLinecap="round" />

          {/* Clipboard & Arm */}
          <rect
            x="294"
            y="186"
            width="52"
            height="68"
            rx="7"
            fill="#F4EDE9"
            stroke="#1C1C1C"
            strokeWidth="2.3"
          />
          {/* Clipboard top clip */}
          <path
            d="M310 186 L310 181 C310 178, 313 176, 316 176 L324 176 C327 176, 330 178, 330 181 L330 186"
            fill="#F4EDE9"
            stroke="#1C1C1C"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Crimson blood-drop badge on clipboard */}
          <path
            d="M320 202 C320 202, 326 210, 326 214 C326 217.3, 323.3 220, 320 220 C316.7 220, 314 217.3, 314 214 C314 210, 320 202, 320 202 Z"
            fill="#C21F24"
            fillOpacity="0.22"
            stroke="#C21F24"
            strokeWidth="1.8"
          />
          <path d="M306 232 L334 232 M306 240 L326 240" stroke="#1C1C1C" strokeWidth="1.7" strokeLinecap="round" opacity="0.45" />

          {/* Scientist hand gripping clipboard */}
          <path
            d="M348 214 L310 246 C304 250, 297 248, 294 242 C292 238, 294 233, 299 231 L293 229 C290 226, 292 221, 297 221 L293 219 C290 216, 292 211, 298 212"
            fill="#EAD4CE"
            stroke="#1C1C1C"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* ── FOREGROUND LEFT CHARACTER: DOCTOR WITH MASK & STETHOSCOPE ── */}
        <g className="animate-char-breathe">
          {/* Shoulders & V-neck coat fill (covers scientist lower overlap cleanly) */}
          <path
            d="M78 272 C92 234, 130 216, 174 216 C218 216, 250 240, 258 288 L260 338 C210 356, 140 352, 86 320 Z"
            fill="#E7CCC5"
          />
          <path
            d="M84 266 C100 232, 132 218, 174 218 C218 218, 250 244, 256 296 L258 338"
            stroke="#1C1C1C"
            strokeWidth="2.4"
            strokeLinecap="round"
          />

          {/* Neck & collar */}
          <path
            d="M150 202 L150 218 C150 224, 194 224, 194 218 L194 202"
            fill="#E7CCC5"
            stroke="#1C1C1C"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          {/* V-neck */}
          <path
            d="M148 218 L172 288 L196 218"
            stroke="#1C1C1C"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Stethoscope */}
          <path
            d="M142 220 C124 238, 118 264, 120 282 C122 292, 132 294, 138 284 C144 274, 138 258, 130 256"
            stroke="#1C1C1C"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="122" cy="288" r="3" stroke="#1C1C1C" strokeWidth="2" />
          <circle cx="132" cy="288" r="3" stroke="#1C1C1C" strokeWidth="2" />
          <path
            d="M202 220 C216 236, 222 254, 222 268"
            stroke="#1C1C1C"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Stethoscope chest-piece with crimson clinical accent */}
          <circle cx="222" cy="276" r="8" fill="#F4EDE9" stroke="#1C1C1C" strokeWidth="2.2" />
          <circle cx="222" cy="276" r="3" fill="#C21F24" />

          {/* Doctor Head & Ears */}
          <path
            d="M138 158 C130 158, 128 172, 136 176"
            fill="#E7CCC5"
            stroke="#1C1C1C"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <path
            d="M204 158 C212 158, 214 172, 206 176"
            fill="#E7CCC5"
            stroke="#1C1C1C"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <path
            d="M140 150 C138 182, 152 204, 172 204 C192 204, 206 182, 204 150"
            fill="#E7CCC5"
            stroke="#1C1C1C"
            strokeWidth="2.3"
            strokeLinecap="round"
          />

          {/* Swept Hair */}
          <path
            d="M138 156 C134 134, 146 112, 178 112 C202 112, 212 128, 206 154 C202 142, 194 136, 174 138 C158 140, 146 146, 138 156 Z"
            fill="#E7CCC5"
            stroke="#1C1C1C"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M144 128 L136 122 C142 120, 150 118, 158 118"
            stroke="#1C1C1C"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Smiling Eyebrows & Closed-Arc Eyes */}
          <path d="M152 146 C156 143, 162 143, 165 146" stroke="#1C1C1C" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M179 146 C183 143, 189 143, 192 146" stroke="#1C1C1C" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M154 156 C157 152, 163 152, 166 156" stroke="#1C1C1C" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M178 156 C181 152, 187 152, 190 156" stroke="#1C1C1C" strokeWidth="2.2" strokeLinecap="round" />

          {/* Surgical Face Mask */}
          <path
            d="M146 170 C160 166, 184 166, 198 170 C198 188, 186 200, 172 200 C158 200, 146 188, 146 170 Z"
            fill="#FAF7F4"
            stroke="#1C1C1C"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M138 164 L147 171 M206 164 L197 171" stroke="#1C1C1C" strokeWidth="2" strokeLinecap="round" />
          <path d="M154 190 C164 194, 180 194, 190 190" stroke="#1C1C1C" strokeWidth="1.6" strokeLinecap="round" opacity="0.4" />

          {/* Relaxed Hand & Forearm at bottom */}
          <path
            d="M132 324 L182 316 C188 315, 194 318, 198 324 L204 334 M192 320 L196 334 M184 322 L187 336 M176 324 L178 336"
            stroke="#1C1C1C"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* ── TRIM-PATH ANIMATED BOTANICAL VINES & LEAVES AT BOTTOM ── */}
        {/* Left Vine */}
        <path
          d="M110 344 C82 344, 58 332, 40 318"
          stroke="#1C1C1C"
          strokeWidth="2.1"
          strokeLinecap="round"
          className="animate-vine-draw"
        />
        <g className="animate-leaf-pop" style={{ transformOrigin: "54px 326px" }}>
          <path
            d="M54 326 C44 316, 48 304, 62 310 C64 320, 58 326, 54 326 Z"
            fill="#FAF7F4"
            stroke="#1C1C1C"
            strokeWidth="2"
          />
          <path
            d="M72 336 C68 348, 80 354, 86 342 C82 336, 76 335, 72 336 Z"
            fill="#FAF7F4"
            stroke="#1C1C1C"
            strokeWidth="2"
          />
        </g>
        <circle cx="96" cy="296" r="3.2" stroke="#C21F24" strokeWidth="1.8" className="animate-sparkle" />

        {/* Right Vine */}
        <path
          d="M258 338 C294 326, 336 308, 368 278"
          stroke="#1C1C1C"
          strokeWidth="2.1"
          strokeLinecap="round"
          className="animate-vine-draw"
          style={{ animationDelay: "-0.8s" }}
        />
        <g className="animate-leaf-pop" style={{ transformOrigin: "320px 312px", animationDelay: "-0.8s" }}>
          <path
            d="M294 326 C296 340, 310 344, 314 330 C306 324, 298 324, 294 326 Z"
            fill="#FAF7F4"
            stroke="#1C1C1C"
            strokeWidth="2"
          />
          <path
            d="M324 312 C328 326, 342 328, 344 314 C336 308, 328 309, 324 312 Z"
            fill="#FAF7F4"
            stroke="#1C1C1C"
            strokeWidth="2"
          />
          <path
            d="M352 292 C346 280, 356 270, 366 280 C364 288, 358 292, 352 292 Z"
            fill="#FAF7F4"
            stroke="#1C1C1C"
            strokeWidth="2"
          />
        </g>
        <circle cx="372" cy="294" r="3" stroke="#C21F24" strokeWidth="1.8" className="animate-sparkle" />
      </svg>
    </div>
  );
}
