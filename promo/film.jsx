import React from "react";
import {
  registerRoot,
  Composition,
  AbsoluteFill as Fill,
  Img,
  staticFile,
  useCurrentFrame,
} from "remotion";
const c = (x) => Math.min(1, Math.max(0, x)),
  e = (x) => 1 - (1 - c(x)) ** 4,
  s = (x) => c(x) ** 2 * (3 - 2 * c(x)),
  p = (x, y, w, h) => ({
    position: "absolute",
    left: x,
    top: y,
    width: w,
    height: h,
  }),
  gold = "#ce6000",
  ink = "#291b11",
  shadow = "0 24px 70px #71360422,0 4px 10px #7136040c",
  center = { display: "flex", alignItems: "center", justifyContent: "center" };
const pic = (name, style) => (
  <Img src={staticFile(name + ".png")} style={style} />
);
const logo = (w, style) => (
  <Img src={staticFile("logo.svg")} style={{ ...style, width: w }} />
);
function Star({ x, y, r, a = 0 }) {
  return (
    <svg
      viewBox="0 0 100 100"
      style={{
        ...p(x - r, y - r, 2 * r, 2 * r),
        transform: "rotate(" + a + "deg)",
      }}
    >
      <path
        fill="#f3a322"
        d="M50 0 Q54 45 100 50 Q55 54 50 100 Q45 55 0 50 Q46 45 50 0"
      />
    </svg>
  );
}
function Type({ x = 960, y, size = 88, t, children, color = ink }) {
  let k = e(t / 0.75);
  return (
    <div
      style={{
        ...p(x, y),
        fontSize: size,
        color,
        fontWeight: 700,
        letterSpacing: "-.045em",
        opacity: k,
        transform: "translate(-50%,-50%) translateY(" + 70 * (1 - k) + "px)",
      }}
    >
      {children}
    </div>
  );
}
function Card({ i, x, y, w, t, name = "light", a = 0 }) {
  let k = e(t / 0.76),
    h = (w * (name === "ai" ? 354 : 318)) / 304;
  return (
    <div
      style={{
        ...p(x - w / 2, y - h / 2, w, h),
        overflow: "hidden",
        borderRadius: w * 0.048,
        boxShadow: shadow,
        opacity: k,
        transform:
          "translateY(" +
          135 * (1 - k) +
          "px) rotate(" +
          a +
          "deg) scale(" +
          (0.86 + 0.14 * k) +
          ")",
      }}
    >
      {pic(name, {
        ...p((-w * (80 + i * 324)) / 304, (-w * 375) / 304, (w * 1440) / 304),
      })}
    </div>
  );
}
function Bar({ t, ai = false }) {
  let str = ai ? "免费的开源图标" : "https://www.shenduzhiyou.com/",
    k = e(t / 0.65),
    j = c((t - 0.55) / (ai ? 1.9 : 0.34)),
    fire = s((t - (ai ? 2.54 : 1.28)) / 0.2);
  return (
    <div
      style={{
        ...p(290, 0, 1340, 138),
        ...center,
        gap: 30,
        background: "white",
        borderRadius: 90,
        boxShadow: shadow,
        border: "3px solid #f5bb76",
        opacity: k,
        transform: "translateY(" + 50 * (1 - k) + "px)",
        fontSize: 47,
        padding: "0 24px 0 52px",
      }}
    >
      <svg
        width="54"
        height="54"
        viewBox="0 0 50 50"
        fill="none"
        stroke={gold}
        strokeWidth={4}
      >
        <circle cx={20} cy={20} r={14} />
        <path d="M31 31L44 44" />
      </svg>
      <div style={{ flex: 1, fontFamily: ai ? "inherit" : "Arial" }}>
        {str.slice(0, Math.floor(j * str.length))}
        <span style={{ opacity: j === 1 ? 0 : 1, color: gold }}>|</span>
      </div>
      <div
        style={{
          background: fire > 0.5 ? "#b74a00" : "#e37a02",
          borderRadius: 65,
          color: "white",
          fontSize: 36,
          fontWeight: 700,
          padding: "19px 39px",
          transform: "scale(" + (1 - 0.1 * Math.sin(fire * Math.PI)) + ")",
        }}
      >
        {ai ? "✦ AI 语义" : "自动解析"}
      </div>
    </div>
  );
}
const Film = () => {
  let t = useCurrentFrame() / 60,
    N = s((t - 20.45) / 0.55) * (1 - s((t - 27.55) / 0.55)),
    out = s((t - 4.25) / 0.8),
    z = s((t - 8.3) / 0.95),
    b = s((t - 14.2) / 0.85),
    q = s((t - 17) / 1),
    u = s((t - 33.45) / 0.8),
    v = s((t - 38.25) / 0.88);
  return (
    <Fill
      style={{
        background:
          "radial-gradient(ellipse at 60% 18%,#ffebc9,transparent 58%),radial-gradient(ellipse at 10% 95%,#ffe4b9,transparent 50%),#fbf8f2",
        fontFamily: "Microsoft YaHei",
        whiteSpace: "nowrap",
        color: ink,
      }}
    >
      <Fill
        style={{
          background: "radial-gradient(ellipse at 60% 15%,#58330f,#1c130e 65%)",
          opacity: N,
        }}
      />
      {Array.from({ length: 3 }, (_, i) => (
        <div
          key={i}
          style={{
            ...p(
              960 - 435 - 225 * i,
              105 - 225 * i,
              870 + 450 * i,
              870 + 450 * i,
            ),
            border: "2px solid #dc8e2529",
            borderRadius: "50%",
            transform: "scale(" + (1 + 0.06 * Math.sin(t + i)) + ")",
          }}
        />
      ))}
      {t < 5.1 && (
        <Fill style={{ opacity: 1 - out }}>
          {[
            "LiquidGlass-Vue",
            "Arc UI",
            "Glisse",
            "Vue Bits",
            "Opensource UI",
            "IconPark",
            "Lucide Icons",
            "React Bits",
            "BeUI",
            "Dribbble",
            "Vant",
            "SkillHub",
          ].map((title, i) => {
            let h = i % 4,
              l = e((t - i * 0.115) / 0.6),
              [x, y] = [
                [228, 250],
                [878, 99],
                [1580, 220],
                [1730, 555],
                [1430, 928],
                [680, 932],
                [150, 733],
                [380, 70],
                [1260, 140],
                [1760, 788],
                [218, 476],
                [1000, 1020],
              ][i];
            return (
              <div
                key={i}
                style={{
                  ...p(
                    960 + (x - 960) * (1 - out) - 220,
                    540 + (y - 540) * (1 - out) - 74,
                    440,
                    148,
                  ),
                  borderRadius: 26,
                  background: "white",
                  overflow: "hidden",
                  boxShadow: shadow,
                  transform:
                    "rotate(" +
                    ((i % 2 ? 7 : -9) + 4 * Math.sin(t + i) + out * 80) +
                    "deg) scale(" +
                    l * (1 - out) +
                    ")",
                }}
              >
                <div
                  style={{
                    background: "#f3ede6",
                    padding: "13px 22px",
                    color: "#dc8e35",
                    letterSpacing: 6,
                    fontSize: 15,
                  }}
                >
                  ●●●
                </div>
                <div
                  style={{
                    ...center,
                    gap: 20,
                    fontSize: 32,
                    fontWeight: 700,
                    height: 100,
                  }}
                >
                  <div
                    style={{
                      ...center,
                      width: 56,
                      height: 56,
                      borderRadius: 15,
                      color: "white",
                      background: ["#383052", "#147f76", "#e37a02", "#233244"][
                        h
                      ],
                    }}
                  >
                    {title[0]}
                  </div>
                  {title}
                </div>
              </div>
            );
          })}
          <Type y={450} t={t - 0.45} size={85}>
            那个很好用的网站
          </Type>
          <Type y={600} t={t - 1.42} size={130} color={gold}>
            去哪了？
          </Type>
        </Fill>
      )}
      {t >= 4.55 && t < 9.3 && (
        <Fill
          style={{ opacity: 1 - z, transform: "scale(" + (1 + z * 0.44) + ")" }}
        >
          {Array.from({ length: 16 }, (_, i) => {
            let r = (220 + (i % 3) * 96) * e((t - 4.85) / 1.36),
              a = i * 2.4 + t * 0.1;
            return (
              <Star
                key={i}
                x={960 + 1.85 * r * Math.cos(a)}
                y={478 + r * Math.sin(a)}
                r={
                  (11 + (i % 4) * 6) *
                  s((t - 4.82) / 0.45) *
                  (1 - s((t - 6.1) / 1.6))
                }
                a={t * 35}
              />
            );
          })}
          {logo(284, {
            ...p(818, 398 - 93 * e((t - 5.67) / 0.87)),
            transform:
              "rotate(" +
              -34 * (1 - e((t - 4.55) / 0.68)) +
              "deg) scale(" +
              (e((t - 4.55) / 0.78) +
                0.06 * Math.sin(c((t - 4.95) / 0.6) * Math.PI)) +
              ")",
          })}
          <Type y={682} size={110} t={t - 5.72}>
            Curio · 奇物志
          </Type>
        </Fill>
      )}
      {t > 8.3 && t < 15.1 && (
        <Fill
          style={{
            opacity: z * (1 - b),
            transform:
              "translateY(" +
              (210 * (1 - z) - b * 160) +
              "px) scale(" +
              (0.91 + 0.09 * z + 0.025 * s((t - 9) / 5)) +
              ")",
          }}
        >
          {pic("light", {
            ...p(0, 0, 1920),
            maskImage: "linear-gradient(black 30%,transparent 35.1%)",
          })}
          {[0, 1, 2, 3].map((i) => (
            <Card
              key={i}
              i={i}
              x={309 + 432 * i}
              y={710}
              w={405}
              t={t - 9.17 - i * 0.16}
            />
          ))}
          <Type y={982} size={50} t={t - 10.65}>
            收藏每一次惊喜
          </Type>
        </Fill>
      )}
      {t > 14.45 && t < 21.1 && (
        <Fill
          style={{ opacity: 1 - N, transform: "translateY(" + -90 * N + "px)" }}
        >
          <Type y={343 - 116 * q} size={85} t={t - 14.52}>
            一个链接，<span style={{ color: gold }}>轻松收录。</span>
          </Type>
          <div
            style={{
              ...p(0, 510 - 178 * q),
              transformOrigin: "960px 69px",
              transform: "scale(" + (1 - 0.21 * q) + ")",
            }}
          >
            <Bar t={t - 15} />
          </div>
          <Card x={960} y={744} i={0} w={447} t={t - 17.24} />
          {[0, 1, 2].map((i) => (
            <Star
              key={i}
              x={[670, 1250, 1290][i]}
              y={[650, 835, 570][i]}
              r={
                e((t - 17.65 - i * 0.12) / 0.5) * (26 + 9 * Math.sin(t * 4 + i))
              }
              a={t * 17}
            />
          ))}
        </Fill>
      )}
      {t >= 20.6 && t < 28.2 && (
        <Fill style={{ opacity: N }}>
          <Type y={182} t={t - 20.72} size={81} color="white">
            记不住名字，
            <span style={{ color: "#ffbb55" }}>记得用途就够了。</span>
          </Type>
          <div style={p(0, 300)}>
            <Bar ai t={t - 21.25} />
          </div>
          {[0, 1, 2].map((i) => (
            <Card
              key={i}
              i={i}
              name="ai"
              x={476 + i * 484}
              y={752}
              w={432}
              t={t - 23.95 - i * 0.15}
            />
          ))}
        </Fill>
      )}
      {t >= 27.74 && t < 34.3 && (
        <Fill
          style={{
            opacity: (1 - u) * e((t - 27.74) / 0.65),
            transform: "translateY(" + -u * 230 + "px)",
          }}
        >
          <div
            style={{
              ...p(0, 0, 1920, 1080),
              transformOrigin: "960px 400px",
              transform:
                "scale(" + (1 + 0.52 * (1 - s((t - 28.7) / 1.73))) + ")",
            }}
          >
            {pic("light", p(0, 0, 1920))}
            {pic("dark", {
              ...p(0, 0, 1920),
              clipPath:
                "circle(" + s((t - 30.5) / 1.32) * 2220 + "px at 88% 55%)",
            })}
          </div>
          <Type y={891} size={57} t={t - 28.17}>
            <span
              style={{
                background: "#fffaf1",
                borderRadius: 90,
                padding: "24px 64px",
                boxShadow: shadow,
              }}
            >
              井然有序，随时可寻。
            </span>
          </Type>
        </Fill>
      )}
      {t >= 33.5 && t < 39.2 && (
        <Fill style={{ opacity: 1 - v }}>
          <Type x={645} y={457} t={t - 33.8} size={114}>
            好东西，
          </Type>
          <Type x={693} y={615} t={t - 34.38} size={114} color={gold}>
            值得被发现。
          </Type>
          <div
            style={{
              ...p(1920 - 335 * e((t - 33.55) / 0.8), 0, 480, 1080),
              background: "linear-gradient(120deg,#ffbe37,#d36b04)",
              boxShadow: "-12px 0 70px #a3501622",
            }}
          >
            <div
              style={{
                ...p(-468, 246, 510, 568),
                overflow: "hidden",
                transform:
                  "translateX(" + 520 * (1 - e((t - 34.15) / 0.95)) + "px)",
                clipPath:
                  "inset(0 " + 520 * (1 - e((t - 34.15) / 0.95)) + "px 0 0)",
              }}
            >
              {pic(
                "mascot-peek-strip",
                p(
                  -510 *
                    (t < 34.67
                      ? 0
                      : t < 34.94
                        ? 1
                        : (t > 35.67 && t < 35.96) || (t > 37.2 && t < 38.16)
                          ? 3
                          : 2),
                  0,
                  2040,
                ),
              )}
            </div>
          </div>
          <Star
            x={1280}
            y={270}
            r={e((t - 35) / 0.7) * (33 + 10 * Math.sin(t * 4))}
            a={t * 25}
          />
        </Fill>
      )}
      {t >= 38.3 && (
        <Fill
          style={{ opacity: v, transform: "scale(" + (0.91 + 0.09 * v) + ")" }}
        >
          {pic("mascot", { ...p(415, 344 + 15 * Math.sin(t * 2), 318) })}
          {logo(155, p(778, 369))}
          <Type x={1230} y={438} size={87} t={t - 38.66}>
            Curio · 奇物志
          </Type>
          <Type x={1157} y={634} size={62} t={t - 39.38} color={gold}>
            <span style={{ fontFamily: "Arial", letterSpacing: 1 }}>
              curio.nianshu2022.cn
            </span>
          </Type>
          <Star x={435} y={339} r={22 + 9 * Math.sin(t * 3)} a={t * 23} />
          <Star x={1520} y={326} r={32 + 11 * Math.cos(t * 3)} a={t * 20} />
        </Fill>
      )}
    </Fill>
  );
};
registerRoot(() => (
  <Composition
    id="Curio"
    component={Film}
    durationInFrames={2700}
    fps={60}
    width={1920}
    height={1080}
  />
));
