const heroThreads = document.querySelector(".hero__threads");
const loader = document.querySelector(".loader");
const reveals = document.querySelectorAll(".reveal");
const navToggle = document.querySelector(".nav-toggle");
const navPanel = document.querySelector(".nav-panel");
const navClose = document.querySelector(".nav-panel__close");
const dock = document.querySelector(".site-dock");
const dockItems = document.querySelectorAll(".dock-item");
const audio = document.getElementById("runway-audio");
const vinylPlayer = document.querySelector(".vinyl-player");
const vinylButton = document.querySelector(".vinyl-player__button");
const vinylHint = document.querySelector(".vinyl-player__hint");
const year = document.getElementById("year");
const contactForm = document.querySelector(".contact__form");
const logoImages = document.querySelectorAll(".logo__image");
const themeToggler = document.querySelector(".theme-toggler");
const textRevealCards = document.querySelectorAll("[data-text-reveal-card]");
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointerQuery = window.matchMedia("(pointer: fine)");
const supportsHoverQuery = window.matchMedia("(hover: hover)");
const desktopViewportQuery = window.matchMedia("(min-width: 961px)");
const deviceMemory = Number(navigator.deviceMemory || 0);
const hardwareConcurrency = Number(navigator.hardwareConcurrency || 0);
const interactionResets = [];
let heroThreadsInitialized = false;

let performanceMode = false;

if ("scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}

const setStoredTheme = (isLight) => {
  document.documentElement.classList.toggle("light", isLight);
  themeToggler?.setAttribute("aria-pressed", String(isLight));
  themeToggler?.setAttribute("aria-label", isLight ? "Toggle dark theme" : "Toggle light theme");

  try {
    window.localStorage.setItem("theme", isLight ? "light" : "dark");
  } catch (error) {
    // Storage can be blocked in private contexts; the visual toggle should still work.
  }
};

const getThemeClipPaths = (x, y, radius) => [
  `circle(0px at ${x}px ${y}px)`,
  `circle(${radius}px at ${x}px ${y}px)`
];

const toggleTheme = () => {
  const isLight = document.documentElement.classList.contains("light");
  const applyTheme = () => setStoredTheme(!isLight);

  if (!themeToggler || typeof document.startViewTransition !== "function" || prefersReducedMotion.matches) {
    applyTheme();
    return;
  }

  const viewportWidth = window.visualViewport?.width ?? window.innerWidth;
  const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
  const { left, top, width, height } = themeToggler.getBoundingClientRect();
  const x = left + width / 2;
  const y = top + height / 2;
  const maxRadius = Math.hypot(
    Math.max(x, viewportWidth - x),
    Math.max(y, viewportHeight - y)
  );
  const clipPath = getThemeClipPaths(x, y, maxRadius);
  const root = document.documentElement;

  root.dataset.themeVt = "active";
  root.style.setProperty("--theme-toggle-vt-duration", "480ms");

  const cleanup = () => {
    delete root.dataset.themeVt;
    root.style.removeProperty("--theme-toggle-vt-duration");
  };

  const transition = document.startViewTransition(applyTheme);
  transition.finished?.finally(cleanup);
  transition.ready?.then(() => {
    root.animate(
      { clipPath },
      {
        duration: 480,
        easing: "ease-in-out",
        fill: "forwards",
        pseudoElement: "::view-transition-new(root)"
      }
    );
  });
};

const registerInteractionReset = (reset) => {
  interactionResets.push(reset);
};

const shouldUsePerformanceMode = () => {
  const constrainedMemory = deviceMemory > 0 && deviceMemory <= 4;
  const constrainedCpu = hardwareConcurrency > 0 && hardwareConcurrency <= 4;

  return (
    prefersReducedMotion.matches ||
    !finePointerQuery.matches ||
    !supportsHoverQuery.matches ||
    !desktopViewportQuery.matches ||
    constrainedMemory ||
    constrainedCpu
  );
};

const syncPerformanceMode = () => {
  const nextMode = shouldUsePerformanceMode();
  const didChange = nextMode !== performanceMode;
  document.body.classList.toggle("performance-mode", nextMode);

  if (nextMode && !performanceMode) {
    interactionResets.forEach((reset) => reset());
  }

  performanceMode = nextMode;

  if (didChange) {
    document.dispatchEvent(new CustomEvent("performance-mode-change", { detail: { enabled: nextMode } }));
  }
};

const shouldAnimateInteractions = () => !performanceMode && finePointerQuery.matches && supportsHoverQuery.matches;
const onMediaQueryChange = (query, handler) => {
  if (typeof query.addEventListener === "function") {
    query.addEventListener("change", handler);
    return;
  }

  query.addListener(handler);
};

syncPerformanceMode();
[prefersReducedMotion, finePointerQuery, supportsHoverQuery, desktopViewportQuery].forEach((query) => {
  onMediaQueryChange(query, syncPerformanceMode);
});

const vertexShader = `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const fragmentShader = `
precision highp float;

uniform float iTime;
uniform vec3 iResolution;
uniform vec3 uColor;
uniform float uAmplitude;
uniform float uDistance;
uniform vec2 uMouse;

#define PI 3.1415926538

const int u_line_count = 40;
const float u_line_width = 7.0;
const float u_line_blur = 10.0;

float Perlin2D(vec2 P) {
    vec2 Pi = floor(P);
    vec4 Pf_Pfmin1 = P.xyxy - vec4(Pi, Pi + 1.0);
    vec4 Pt = vec4(Pi.xy, Pi.xy + 1.0);
    Pt = Pt - floor(Pt * (1.0 / 71.0)) * 71.0;
    Pt += vec2(26.0, 161.0).xyxy;
    Pt *= Pt;
    Pt = Pt.xzxz * Pt.yyww;
    vec4 hash_x = fract(Pt * (1.0 / 951.135664));
    vec4 hash_y = fract(Pt * (1.0 / 642.949883));
    vec4 grad_x = hash_x - 0.49999;
    vec4 grad_y = hash_y - 0.49999;
    vec4 grad_results = inversesqrt(grad_x * grad_x + grad_y * grad_y)
        * (grad_x * Pf_Pfmin1.xzxz + grad_y * Pf_Pfmin1.yyww);
    grad_results *= 1.4142135623730950;
    vec2 blend = Pf_Pfmin1.xy * Pf_Pfmin1.xy * Pf_Pfmin1.xy
               * (Pf_Pfmin1.xy * (Pf_Pfmin1.xy * 6.0 - 15.0) + 10.0);
    vec4 blend2 = vec4(blend, vec2(1.0 - blend));
    return dot(grad_results, blend2.zxzx * blend2.wwyy);
}

float pixel(float count, vec2 resolution) {
    return (1.0 / max(resolution.x, resolution.y)) * count;
}

float lineFn(vec2 st, float width, float perc, float offset, vec2 mouse, float time, float amplitude, float distance) {
    float split_offset = (perc * 0.4);
    float split_point = 0.1 + split_offset;

    float amplitude_normal = smoothstep(split_point, 0.7, st.x);
    float amplitude_strength = 0.5;
    float finalAmplitude = amplitude_normal * amplitude_strength
                           * amplitude * (1.0 + (mouse.y - 0.5) * 0.2);

    float time_scaled = time / 10.0 + (mouse.x - 0.5) * 1.0;
    float blur = smoothstep(split_point, split_point + 0.05, st.x) * perc;

    float xnoise = mix(
        Perlin2D(vec2(time_scaled, st.x + perc) * 2.5),
        Perlin2D(vec2(time_scaled, st.x + time_scaled) * 3.5) / 1.5,
        st.x * 0.3
    );

    float y = 0.5 + (perc - 0.5) * distance + xnoise / 2.0 * finalAmplitude;

    float line_start = smoothstep(
        y + (width / 2.0) + (u_line_blur * pixel(1.0, iResolution.xy) * blur),
        y,
        st.y
    );

    float line_end = smoothstep(
        y,
        y - (width / 2.0) - (u_line_blur * pixel(1.0, iResolution.xy) * blur),
        st.y
    );

    return clamp(
        (line_start - line_end) * (1.0 - smoothstep(0.0, 1.0, pow(perc, 0.3))),
        0.0,
        1.0
    );
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;

    float line_strength = 1.0;
    for (int i = 0; i < u_line_count; i++) {
        float p = float(i) / float(u_line_count);
        line_strength *= (1.0 - lineFn(
            uv,
            u_line_width * pixel(1.0, iResolution.xy) * (1.0 - p),
            p,
            (PI * 1.0) * p,
            uMouse,
            iTime,
            uAmplitude,
            uDistance
        ));
    }

    float colorVal = 1.0 - line_strength;
    fragColor = vec4(uColor * colorVal, colorVal);
}

void main() {
    mainImage(gl_FragColor, gl_FragCoord.xy);
}
`;

const initHeroThreads = async () => {
  if (!heroThreads || performanceMode || heroThreadsInitialized) {
    return;
  }

  try {
    heroThreadsInitialized = true;
    const { Renderer, Program, Mesh, Triangle, Color } = await import("https://esm.sh/ogl@1.0.11");
    const renderer = new Renderer({ alpha: true, dpr: Math.min(window.devicePixelRatio, 1.1) });
    const gl = renderer.gl;
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    heroThreads.appendChild(gl.canvas);

    const geometry = new Triangle(gl);
    const program = new Program(gl, {
      vertex: vertexShader,
      fragment: fragmentShader,
      uniforms: {
        iTime: { value: 0 },
        iResolution: { value: new Float32Array([gl.canvas.width, gl.canvas.height, gl.canvas.width / gl.canvas.height]) },
        uColor: { value: new Color(0.72, 0.75, 0.8) },
        uAmplitude: { value: 1.05 },
        uDistance: { value: 0.2 },
        uMouse: { value: new Float32Array([0.5, 0.5]) }
      }
    });

    const scene = new Mesh(gl, { geometry, program });
    let animationFrameId = 0;
    let isAnimating = false;
    let isVisible = document.visibilityState === "visible";
    let isInView = true;
    let currentMouse = [0.5, 0.5];
    let targetMouse = [0.5, 0.5];

    const resize = () => {
      const { clientWidth, clientHeight } = heroThreads;

      if (!clientWidth || !clientHeight) {
        return;
      }

      renderer.setSize(clientWidth, clientHeight);
      program.uniforms.iResolution.value[0] = clientWidth;
      program.uniforms.iResolution.value[1] = clientHeight;
      program.uniforms.iResolution.value[2] = clientWidth / clientHeight;
    };

    const handleMouseMove = (event) => {
      const rect = heroThreads.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = 1 - (event.clientY - rect.top) / rect.height;
      targetMouse = [x, y];
    };

    const handleMouseLeave = () => {
      targetMouse = [0.5, 0.5];
    };

    const render = (time) => {
      if (!isAnimating) {
        return;
      }

      currentMouse[0] += 0.05 * (targetMouse[0] - currentMouse[0]);
      currentMouse[1] += 0.05 * (targetMouse[1] - currentMouse[1]);
      program.uniforms.uMouse.value[0] = currentMouse[0];
      program.uniforms.uMouse.value[1] = currentMouse[1];
      program.uniforms.iTime.value = time * 0.001;
      renderer.render({ scene });
      animationFrameId = window.requestAnimationFrame(render);
    };

    const stopRender = () => {
      if (!isAnimating) {
        return;
      }

      isAnimating = false;
      window.cancelAnimationFrame(animationFrameId);
      animationFrameId = 0;
    };

    const startRender = () => {
      if (isAnimating || !isVisible || !isInView) {
        return;
      }

      isAnimating = true;
      animationFrameId = window.requestAnimationFrame(render);
    };

    const visibilityObserver = new IntersectionObserver(
      ([entry]) => {
        isInView = Boolean(entry?.isIntersecting);

        if (isInView) {
          startRender();
        } else {
          stopRender();
        }
      },
      { threshold: 0.05 }
    );

    const handleVisibilityChange = () => {
      isVisible = document.visibilityState === "visible";

      if (isVisible) {
        startRender();
      } else {
        stopRender();
      }
    };

    const handlePerformanceModeChange = (event) => {
      if (event.detail.enabled) {
        stopRender();
        return;
      }

      startRender();
    };

    registerInteractionReset(stopRender);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    document.addEventListener("performance-mode-change", handlePerformanceModeChange);
    visibilityObserver.observe(heroThreads);
    heroThreads.parentElement?.addEventListener("pointermove", handleMouseMove, { passive: true });
    heroThreads.parentElement?.addEventListener("pointerleave", handleMouseLeave, { passive: true });
    resize();
    startRender();

    window.addEventListener(
      "beforeunload",
      () => {
        stopRender();
        visibilityObserver.disconnect();
        window.removeEventListener("resize", resize);
        document.removeEventListener("visibilitychange", handleVisibilityChange);
        document.removeEventListener("performance-mode-change", handlePerformanceModeChange);
        heroThreads.parentElement?.removeEventListener("pointermove", handleMouseMove);
        heroThreads.parentElement?.removeEventListener("pointerleave", handleMouseLeave);
        if (heroThreads.contains(gl.canvas)) {
          heroThreads.removeChild(gl.canvas);
        }
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      },
      { once: true }
    );
  } catch (error) {
    heroThreadsInitialized = false;
    heroThreads.setAttribute("data-threads-fallback", "true");
  }
};

document.addEventListener("performance-mode-change", (event) => {
  if (!event.detail.enabled) {
    initHeroThreads();
  }
});

const hideLoader = () => {
  if (!loader) {
    return;
  }

  window.setTimeout(() => {
    loader.classList.add("is-hidden");
  }, 700);
};

document.addEventListener("DOMContentLoaded", () => {
  setStoredTheme(document.documentElement.classList.contains("light"));
  themeToggler?.addEventListener("click", toggleTheme);
  hideLoader();
});

window.addEventListener("load", () => {
  hideLoader();
});

initHeroThreads();

if (year) {
  year.textContent = new Date().getFullYear();
}

logoImages.forEach((image) => {
  const parentLogo = image.closest(".logo");

  const activateLogoImage = () => {
    if (parentLogo) {
      parentLogo.classList.add("has-image");
    }
  };

  if (image.complete && image.naturalWidth > 0) {
    activateLogoImage();
  } else {
    image.addEventListener("load", activateLogoImage);
  }

  image.addEventListener("error", () => {
    image.remove();
  });
});

const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.16 }
);

reveals.forEach((element) => revealObserver.observe(element));

if (navToggle && navPanel) {
  const setMenuState = (isOpen) => {
    navPanel.classList.toggle("is-open", isOpen);
    navToggle.setAttribute("aria-expanded", String(isOpen));
    navPanel.setAttribute("aria-hidden", String(!isOpen));
    document.body.classList.toggle("nav-open", isOpen);
  };

  navToggle.addEventListener("click", () => {
    const isOpen = !navPanel.classList.contains("is-open");
    setMenuState(isOpen);
  });

  if (navClose) {
    navClose.addEventListener("click", () => {
      setMenuState(false);
    });
  }

  navPanel.addEventListener("click", (event) => {
    if (event.target === navPanel) {
      setMenuState(false);
    }
  });

  navPanel.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      setMenuState(false);
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && navPanel.classList.contains("is-open")) {
      setMenuState(false);
    }
  });
}

if (dock && dockItems.length) {
  const distance = 170;
  let pointerX = 0;
  let itemCenters = [];
  let dockFrame = 0;

  const getDockSizes = () => {
    if (window.matchMedia("(max-width: 760px)").matches) {
      return { maxScale: 1.12, maxLift: 8 };
    }

    return { maxScale: 1.28, maxLift: 10 };
  };

  const resetDock = () => {
    window.cancelAnimationFrame(dockFrame);
    dockFrame = 0;
    dockItems.forEach((item) => {
      item.style.transform = "";
    });
  };

  const updateDockMetrics = () => {
    itemCenters = Array.from(dockItems, (item) => {
      const rect = item.getBoundingClientRect();
      return rect.left + rect.width / 2;
    });
  };

  const renderDock = () => {
    dockFrame = 0;

    if (!shouldAnimateInteractions()) {
      resetDock();
      return;
    }

    const { maxScale, maxLift } = getDockSizes();

    dockItems.forEach((item) => {
      const index = Number(item.dataset.dockIndex);
      const proximity = Math.max(0, 1 - Math.abs(pointerX - itemCenters[index]) / distance);
      const scale = 1 + (maxScale - 1) * proximity;
      item.style.transform = `translate3d(0, ${-maxLift * proximity}px, 0) scale(${scale})`;
    });
  };

  const queueDockRender = () => {
    if (dockFrame) {
      return;
    }

    dockFrame = window.requestAnimationFrame(renderDock);
  };

  dockItems.forEach((item, index) => {
    item.dataset.dockIndex = String(index);
  });

  registerInteractionReset(resetDock);
  window.addEventListener("resize", () => {
    updateDockMetrics();
    queueDockRender();
  });
  dock.addEventListener("pointerenter", () => {
    if (!shouldAnimateInteractions()) {
      return;
    }

    updateDockMetrics();
  });
  dock.addEventListener("pointermove", (event) => {
    pointerX = event.clientX;
    queueDockRender();
  }, { passive: true });

  dock.addEventListener("mouseleave", resetDock);
}

if (audio && vinylButton && vinylPlayer) {
  let audioReady = false;

  const updateHint = (message) => {
    if (vinylHint) {
      vinylHint.textContent = message;
    }
  };

  audio.addEventListener("canplaythrough", () => {
    audioReady = true;
    updateHint("Press the vinyl to play");
  });

  audio.addEventListener("loadedmetadata", () => {
    audioReady = true;
  });

  audio.addEventListener("error", () => {
    audioReady = false;
    updateHint("Audio file could not be loaded");
  });

  vinylButton.addEventListener("click", async () => {
    if (!audioReady && audio.readyState >= 2) {
      audioReady = true;
    }

    if (!audioReady) {
      updateHint("Audio file could not be loaded");
      return;
    }

    if (audio.paused) {
      try {
        await audio.play();
        vinylPlayer.classList.add("is-playing");
        updateHint("Now spinning");
      } catch (error) {
        updateHint("Playback needs a direct user click");
      }
    } else {
      audio.pause();
      vinylPlayer.classList.remove("is-playing");
      updateHint("Paused");
    }
  });
}

document.querySelectorAll(".product-card, .collection-card").forEach((card) => {
  let frameId = 0;
  let pointerEvent = null;

  const resetCard = () => {
    window.cancelAnimationFrame(frameId);
    frameId = 0;
    pointerEvent = null;
    card.style.transform = "";
  };

  const renderCardTilt = () => {
    frameId = 0;

    if (!pointerEvent || !shouldAnimateInteractions()) {
      resetCard();
      return;
    }

    const rect = card.getBoundingClientRect();
    const x = ((pointerEvent.clientX - rect.left) / rect.width - 0.5) * 6;
    const y = ((pointerEvent.clientY - rect.top) / rect.height - 0.5) * -6;
    card.style.transform = `perspective(1000px) rotateX(${y}deg) rotateY(${x}deg) translate3d(0, -6px, 0)`;
  };

  registerInteractionReset(resetCard);
  card.addEventListener("pointermove", (event) => {
    pointerEvent = event;

    if (frameId || !shouldAnimateInteractions()) {
      return;
    }

    frameId = window.requestAnimationFrame(renderCardTilt);
  }, { passive: true });
  card.addEventListener("pointerleave", resetCard);
});

textRevealCards.forEach((card) => {
  let frameId = 0;
  let pointerEvent = null;

  const setReveal = (event) => {
    frameId = 0;

    if (!event || prefersReducedMotion.matches) {
      return;
    }

    const rect = card.getBoundingClientRect();
    const relativeX = event.clientX - rect.left;
    const widthPercentage = Math.max(0, Math.min(100, (relativeX / rect.width) * 100));
    const rotateDeg = (widthPercentage - 50) * 0.1;

    card.classList.add("is-active");
    card.style.setProperty("--reveal-width", `${widthPercentage}%`);
    card.style.setProperty("--reveal-left", `${widthPercentage}%`);
    card.style.setProperty("--reveal-rotate", `${rotateDeg}deg`);
    card.style.setProperty("--reveal-active", "1");
  };

  const queueReveal = (event) => {
    pointerEvent = event;

    if (frameId) {
      return;
    }

    frameId = window.requestAnimationFrame(() => setReveal(pointerEvent));
  };

  const resetReveal = () => {
    window.cancelAnimationFrame(frameId);
    frameId = 0;
    pointerEvent = null;
    card.classList.remove("is-active");
    card.style.setProperty("--reveal-width", "0%");
    card.style.setProperty("--reveal-left", "0%");
    card.style.setProperty("--reveal-rotate", "-5deg");
    card.style.setProperty("--reveal-active", "0");
  };

  registerInteractionReset(resetReveal);
  card.addEventListener("pointerenter", queueReveal, { passive: true });
  card.addEventListener("pointermove", queueReveal, { passive: true });
  card.addEventListener("pointerdown", (event) => {
    card.setPointerCapture?.(event.pointerId);
    queueReveal(event);
  }, { passive: true });
  card.addEventListener("pointerup", resetReveal, { passive: true });
  card.addEventListener("pointercancel", resetReveal, { passive: true });
  card.addEventListener("pointerleave", resetReveal, { passive: true });
});

if (contactForm) {
  contactForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const button = contactForm.querySelector("button");
    if (button) {
      const originalText = button.textContent;
      button.textContent = "Access Requested";
      button.disabled = true;
      window.setTimeout(() => {
        button.textContent = originalText;
        button.disabled = false;
        contactForm.reset();
      }, 1800);
    }
  });
}
