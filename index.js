function main() {
  document.getElementById("usernameForm").addEventListener("submit", (e) => {
    e.preventDefault();

    const username = document.getElementById("usernameInput").value;

    fetchSkin(username);
  });
}

async function fetchSkin(username) {
  try {
    showLoader();
    const res = await fetch(
      "https://mojang.nemesisas.dev/api/get-profile/" + username,
    );
    if (res.status != 200) {
      throw new Error("An error occurred while fetching skin!");
    }

    const json = await res.json();
    const textureProp = json.properties.filter(prop => prop.name === "textures");

    if (textureProp.length === 0) {
      throw new Error("No skin found!");
    }

    const textureData = JSON.parse(atob(textureProp[0].value));
    const skinUrl = textureData.textures.SKIN.url;

    const isSlim = json.isSlim;
    const isLegacy = !isSlim && (await isLegacySkin(skinUrl));

    await applyModel(isSlim, isLegacy);
    await changeTexture(skinUrl);
  } catch (err) {
    showToast(err.message || "An error occurred while fetching skin!");
    console.error(err);
  } finally {
    hideLoader();
  }
}

function isLegacySkin(skinUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img.naturalWidth === img.naturalHeight * 2);
    img.onerror = () => reject(new Error("Failed to load skin texture!"));
    img.src = skinUrl;
  });
}

const SLIM_MODEL = "./assets/MCCharacter_slim.glb";
const REGULAR_MODEL = "./assets/MCCharacter_regular.glb";
const LEGACY_MODEL = "./assets/MCCharacter_regular_legacy.glb";

function applyModel(isSlim, isLegacy) {
  const viewer = document.getElementById("viewer");
  const desiredSrc = isSlim
    ? SLIM_MODEL
    : isLegacy
      ? LEGACY_MODEL
      : REGULAR_MODEL;
      
  const resolvedDesired = new URL(desiredSrc, document.baseURI).href;
  const resolvedCurrent = viewer.src
    ? new URL(viewer.src, document.baseURI).href
    : null;

  if (resolvedCurrent === resolvedDesired && viewer.loaded) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    viewer.addEventListener("load", () => resolve(), { once: true });
    viewer.addEventListener(
      "error",
      () => reject(new Error("Failed to load character model!")),
      { once: true },
    );

    if (resolvedCurrent !== resolvedDesired) {
      viewer.src = desiredSrc;
    }
  });
}

async function changeTexture(textureUrl) {
  const viewer = document.getElementById("viewer");
  const material = viewer.model.materials[0];
  const textureObj = await viewer.createTexture(textureUrl);
  material.pbrMetallicRoughness.baseColorTexture.setTexture(textureObj);

  const scene =
    viewer[
      Object.getOwnPropertySymbols(viewer).find(
        (e) => e.description === "scene",
      )
    ];

  let character;
  scene.traverse((obj) => {
    if (obj.isMesh && obj.name === "Head") character = obj;
  });

  const texture = character.material.map;
  texture.minFilter = 1003; // THREE.NearestFilter
  texture.magFilter = 1003; // THREE.NearestFilter
}

function showToast(message, duration = 4000) {
  const container = document.getElementById("toastContainer");

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;

  container.appendChild(toast);

  requestAnimationFrame(() => toast.classList.add("show"));

  setTimeout(() => {
    toast.classList.remove("show");
    toast.addEventListener("transitionend", () => toast.remove(), {
      once: true,
    });
  }, duration);
}

function showLoader() {
  document.getElementById("loaderOverlay").classList.remove("hidden");
}

function hideLoader() {
  document.getElementById("loaderOverlay").classList.add("hidden");
}

window.onload = main;
