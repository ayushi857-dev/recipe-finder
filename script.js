const API = "https://www.themealdb.com/api/json/v1/1";

const form = document.getElementById("search-form");
const queryInput = document.getElementById("query");
const surpriseBtn = document.getElementById("surprise");
const chips = document.getElementById("chips");
const grid = document.getElementById("grid");
const status = document.getElementById("status");
const modal = document.getElementById("modal");
const modalBody = document.getElementById("modal-body");
const closeBtn = document.getElementById("close");

// ---------- Helpers ----------
function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function setStatus(message, isError = false) {
  if (!message) {
    status.classList.add("hidden");
    status.textContent = "";
    return;
  }
  status.classList.remove("hidden");
  status.classList.toggle("error", isError);
  status.textContent = message;
}

function showLoader() {
  setStatus("");
  grid.innerHTML = Array.from({ length: 6 })
    .map(() => `<div class="skeleton"></div>`)
    .join("");
}

// ---------- API ----------
async function apiGet(path) {
  const res = await fetch(`${API}/${path}`);
  if (!res.ok) throw new Error(`Network error (${res.status})`);
  return res.json();
}

async function searchMeals(term) {
  const data = await apiGet(`search.php?s=${encodeURIComponent(term)}`);
  return data.meals || [];
}

async function filterByCategoryOrArea(term) {
  // Used for chip "vegetarian" and other category-like names
  const data = await apiGet(`filter.php?c=${encodeURIComponent(term)}`);
  return data.meals || [];
}

async function randomMeal() {
  const data = await apiGet("random.php");
  return data.meals?.[0] ?? null;
}

async function lookupMeal(id) {
  const data = await apiGet(`lookup.php?i=${id}`);
  return data.meals?.[0] ?? null;
}

// ---------- Render ----------
function renderGrid(meals) {
  if (!meals.length) {
    grid.innerHTML = "";
    setStatus("No recipes found. Try another search! 🥲");
    return;
  }
  setStatus("");
  grid.innerHTML = meals
    .map(
      (m, i) => `
      <article class="card" data-id="${m.idMeal}" style="--delay:${Math.min(i * 0.06, 0.6)}s">
        <img src="${escapeHtml(m.strMealThumb)}" alt="${escapeHtml(m.strMeal)}" loading="lazy" />
        <div class="card-body">
          <div class="card-title">${escapeHtml(m.strMeal)}</div>
          <div class="tags">
            ${m.strCategory ? `<span class="tag">${escapeHtml(m.strCategory)}</span>` : ""}
            ${m.strArea ? `<span class="tag">${escapeHtml(m.strArea)}</span>` : ""}
          </div>
        </div>
      </article>`
    )
    .join("");
}

function getIngredients(meal) {
  const list = [];
  for (let i = 1; i <= 20; i++) {
    const name = meal[`strIngredient${i}`];
    const measure = meal[`strMeasure${i}`];
    if (name && name.trim()) list.push({ name: name.trim(), measure: (measure || "").trim() });
  }
  return list;
}

function openModal(meal) {
  const ingredients = getIngredients(meal);
  const youtube = meal.strYoutube
    ? `<a class="yt" href="${escapeHtml(meal.strYoutube)}" target="_blank" rel="noopener">▶ Watch on YouTube</a>`
    : "";

  modalBody.innerHTML = `
    <img class="modal-img" src="${escapeHtml(meal.strMealThumb)}" alt="${escapeHtml(meal.strMeal)}" />
    <div class="modal-content">
      <h2>${escapeHtml(meal.strMeal)}</h2>
      <p class="meta">${escapeHtml(meal.strCategory || "")} ${meal.strArea ? "• " + escapeHtml(meal.strArea) : ""}</p>

      <h3>Ingredients (${ingredients.length})</h3>
      <ul class="ingredients">
        ${ingredients
          .map(
            (ing, i) =>
              `<li style="--d:${Math.min(i * 0.03, 0.8)}s">${escapeHtml(ing.name)} <span>${escapeHtml(ing.measure)}</span></li>`
          )
          .join("")}
      </ul>

      <h3>Instructions</h3>
      <p class="instructions">${escapeHtml(meal.strInstructions || "No instructions provided.")}</p>
      ${youtube}
    </div>`;

  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

function closeModal() {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

// ---------- Actions ----------
async function search(term) {
  const clean = term.trim();
  if (!clean) {
    queryInput.focus();
    return;
  }
  showLoader();
  try {
    let meals = await searchMeals(clean);
    if (!meals.length) meals = await filterByCategoryOrArea(clean).catch(() => []);
    renderGrid(meals);
  } catch (err) {
    grid.innerHTML = "";
    setStatus("Something went wrong: " + err.message, true);
  }
}

async function surprise() {
  showLoader();
  try {
    const meal = await randomMeal();
    if (meal) renderGrid([meal]);
    else renderGrid([]);
  } catch (err) {
    grid.innerHTML = "";
    setStatus("Could not fetch a random recipe: " + err.message, true);
  }
}

// ---------- Events ----------
form.addEventListener("submit", (e) => {
  e.preventDefault();
  search(queryInput.value);
});

surpriseBtn.addEventListener("click", surprise);

chips.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-q]");
  if (!btn) return;
  chips.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
  queryInput.value = btn.dataset.q;
  search(btn.dataset.q);
});

grid.addEventListener("click", async (e) => {
  const card = e.target.closest(".card");
  if (!card) return;
  const meal = await lookupMeal(card.dataset.id).catch(() => null);
  if (meal) openModal(meal);
  else setStatus("Could not load this recipe.", true);
});

closeBtn.addEventListener("click", closeModal);
modal.addEventListener("click", (e) => {
  if (e.target === modal) closeModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModal();
});

// Initial load
search("chicken");
