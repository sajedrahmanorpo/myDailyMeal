"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { banglaName, banglaCategory, translateQuery } from "./bangla";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const MEALS = ["Breakfast", "Lunch", "Dinner", "Snack"];
const MEAL_BN = {
  Breakfast: "সকালের নাস্তা", Lunch: "দুপুরের খাবার",
  Dinner: "রাতের খাবার", Snack: "হালকা খাবার",
};
const GOALS = {
  maintain: { label: "Maintain weight · ওজন ঠিক রাখা", perKg: 1.6 },
  muscle: { label: "Build muscle · পেশি বাড়ানো", perKg: 2.0 },
  fatloss: { label: "Lose fat, keep muscle · চর্বি কমানো", perKg: 2.2 },
};

// Bangla name first (big), English name smaller underneath, so a food is
// recognisable even when the USDA English name is not understood.
function FoodName({ name }) {
  const bn = banglaName(name);
  if (!bn) return <b>{name}</b>;
  return (<>
    <b className="bn" lang="bn">{bn}</b>
    <small className="en-name">{name}</small>
  </>);
}
const Bn = ({ children }) => <span className="bn" lang="bn">{children}</span>;

const Icon = ({ d }) => (
  <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d.map((p, i) => <path key={i} d={p} />)}
  </svg>
);
const ICONS = {
  target: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z", "M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"],
  search: ["M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z", "m20 20-3.8-3.8"],
  plate: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Z"],
  calendar: ["M5 6h14v14H5Z", "M5 10h14", "M9 3v4M15 3v4"],
  basket: ["M5 9h14l-1.5 11h-11Z", "M8.5 9 12 4l3.5 5"],
  trash: ["M5 7h14", "M10 7V4h4v3", "M7 7l1 13h8l1-13"],
  plus: ["M12 5v14M5 12h14"],
  check: ["m4.5 12.5 5 5 10-11"],
  sunrise: ["M5 18a7 7 0 0 1 14 0", "M3 21h18", "M12 6V3", "m5.6 9.6-1.9-1.9", "m18.4 9.6 1.9-1.9"],
  sun: ["M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z", "M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"],
  moon: ["M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z"],
  apple: ["M12 7c-1-2-3.5-3-5.5-1.8C4 6.8 4.5 11 6 14.5c1.2 2.8 2.6 5 4.2 5 1 0 1.3-.5 1.8-.5s.8.5 1.8.5c1.6 0 3-2.2 4.2-5C19.5 11 20 6.8 17.5 5.2 15.5 4 13 5 12 7Z", "M12 7c0-2 1-3.5 3-4"],
  flame: ["M12 21c-3.5 0-6-2.4-6-5.7C6 11 9.5 8.6 11 5c.3 2 1.2 3.4 2.6 4.4C14.3 7.6 14.5 5.8 14 4c2.6 1.9 4 4.6 4 7.6C18 18 15.4 21 12 21Z"],
  egg: ["M12 3c3 0 6 5.2 6 10a6 6 0 1 1-12 0c0-4.8 3-10 6-10Z"],
  wheat: ["M12 22V10", "M12 10C12 7 10 5 7 5c0 3 2 5 5 5Z", "M12 10c0-3 2-5 5-5 0 3-2 5-5 5Z", "M12 15c0-3-2-5-5-5 0 3 2 5 5 5Z", "M12 15c0-3 2-5 5-5 0 3-2 5-5 5Z"],
  droplet: ["M12 3s6 6.6 6 11a6 6 0 1 1-12 0c0-4.4 6-11 6-11Z"],
};
const MEAL_ICONS = { Breakfast: "sunrise", Lunch: "sun", Dinner: "moon", Snack: "apple" };

// The thala plate as the protein meter: the clay ring fills around the
// plate as today's protein approaches the target.
function PlateRing({ pct, protein, target }) {
  const r = 78;
  const c = 2 * Math.PI * r;
  return (
    <div className="plate-ring" role="progressbar" aria-valuenow={Math.round(pct)}
      aria-valuemin="0" aria-valuemax="100" aria-label="Protein progress">
      <svg viewBox="0 0 180 180" aria-hidden="true">
        <circle className="plate-outer" cx="90" cy="90" r="86" />
        <circle className="plate-track" cx="90" cy="90" r={r} />
        <circle className="plate-fill" cx="90" cy="90" r={r}
          strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
        <circle className="plate-inner" cx="90" cy="90" r="64" />
      </svg>
      <div className="plate-center">
        <b>{fmt(protein)} g</b>
        <span>of {fmt(target)} g protein</span>
        <span className="bn" lang="bn">প্রোটিন</span>
        <em>{Math.round(pct)}%</em>
      </div>
    </div>
  );
}

const round1 = (n) => Math.round(n * 10) / 10;
const fmt = (n) => (n == null || Number.isNaN(n) ? "—" : round1(n).toLocaleString());

function nutritionFor(food, grams) {
  const f = grams / 100;
  return {
    protein: (food.protein_g ?? 0) * f,
    calories: (food.calories_kcal ?? 0) * f,
    carbs: (food.carbs_g ?? 0) * f,
    fat: (food.fat_g ?? 0) * f,
  };
}

export default function Home() {
  const [apiLive, setApiLive] = useState(null); // null=checking, true, false
  const [fallbackFoods, setFallbackFoods] = useState([]);
  const [query, setQuery] = useState("");
  const [minProtein, setMinProtein] = useState(0);
  const [category, setCategory] = useState("");
  const [categories, setCategories] = useState([]);
  const [sort, setSort] = useState("relevance");
  const [results, setResults] = useState([]);
  const [resultTotal, setResultTotal] = useState(0);
  const [searchState, setSearchState] = useState("idle");
  const [addTo, setAddTo] = useState("Breakfast");
  const [plan, setPlan] = useState({ Breakfast: [], Lunch: [], Dinner: [], Snack: [] });
  const [weight, setWeight] = useState(70);
  const [goal, setGoal] = useState("muscle");
  const [proteinTarget, setProteinTarget] = useState(140);
  const [saved, setSaved] = useState([]);
  const [saveName, setSaveName] = useState("Monday");
  const [addedId, setAddedId] = useState(null);
  const [scrolled, setScrolled] = useState(false);
  const loaded = useRef(false);
  const addedTimer = useRef(null);

  // Sticky mini summary appears once the hero has scrolled away.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 430);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Restore saved state from this browser.
  useEffect(() => {
    try {
      const raw = localStorage.getItem("dailymeal-v1")
        || localStorage.getItem("mealthala-v1") // pre-rename keys, migrated on save
        || localStorage.getItem("demeter-v1");
      if (raw) {
        const s = JSON.parse(raw);
        if (s.plan) setPlan(s.plan);
        if (s.weight) setWeight(s.weight);
        if (s.goal) setGoal(s.goal);
        if (s.proteinTarget) setProteinTarget(s.proteinTarget);
        if (s.saved) setSaved(s.saved);
      }
    } catch { /* start fresh */ }
    loaded.current = true;
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    localStorage.setItem("dailymeal-v1",
      JSON.stringify({ plan, weight, goal, proteinTarget, saved }));
  }, [plan, weight, goal, proteinTarget, saved]);

  // Check our own API; fall back to the bundled common-foods file.
  useEffect(() => {
    fetch(`${API}/health`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then(() => {
        setApiLive(true);
        fetch(`${API}/categories`).then((r) => r.json())
          .then((rows) => setCategories(rows.map((r) => r.category)))
          .catch(() => {});
      })
      .catch(() => {
        setApiLive(false);
        fetch("/fallback-foods.json").then((r) => r.json())
          .then((foods) => {
            setFallbackFoods(foods);
            setCategories([...new Set(foods.map((f) => f.category))].sort());
          })
          .catch(() => setSearchState("error"));
      });
  }, []);

  // Debounced search against our API (or the fallback bundle).
  useEffect(() => {
    if (apiLive === null) return;
    setSearchState("loading");
    const t = setTimeout(async () => {
      try {
        if (apiLive) {
          const params = new URLSearchParams({
            q: translateQuery(query), min_protein: String(minProtein), sort, limit: "12",
          });
          if (category) params.set("category", category);
          const res = await fetch(`${API}/foods?${params}`);
          if (!res.ok) throw new Error();
          const body = await res.json();
          setResults(body.foods);
          setResultTotal(body.total);
        } else {
          const tokens = translateQuery(query).toLowerCase().split(/\s+/).filter(Boolean);
          let foods = fallbackFoods.filter((f) =>
            tokens.every((t) => f.name.toLowerCase().includes(t)) &&
            (f.protein_g ?? 0) >= minProtein &&
            (!category || f.category === category));
          if (sort === "protein_desc") foods.sort((a, b) => (b.protein_g ?? 0) - (a.protein_g ?? 0));
          else if (sort === "calories_asc") foods.sort((a, b) => (a.calories_kcal ?? 0) - (b.calories_kcal ?? 0));
          else foods.sort((a, b) => a.name.length - b.name.length);
          setResultTotal(foods.length);
          setResults(foods.slice(0, 12));
        }
        setSearchState("idle");
      } catch {
        setSearchState("error");
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query, minProtein, category, sort, apiLive, fallbackFoods]);

  const mealTotals = useMemo(() => {
    const out = {};
    for (const meal of MEALS) {
      out[meal] = plan[meal].reduce((acc, item) => {
        const n = nutritionFor(item.food, item.grams);
        return { protein: acc.protein + n.protein, calories: acc.calories + n.calories,
                 carbs: acc.carbs + n.carbs, fat: acc.fat + n.fat };
      }, { protein: 0, calories: 0, carbs: 0, fat: 0 });
    }
    return out;
  }, [plan]);

  const day = useMemo(() => MEALS.reduce((acc, meal) => ({
    protein: acc.protein + mealTotals[meal].protein,
    calories: acc.calories + mealTotals[meal].calories,
    carbs: acc.carbs + mealTotals[meal].carbs,
    fat: acc.fat + mealTotals[meal].fat,
  }), { protein: 0, calories: 0, carbs: 0, fat: 0 }), [mealTotals]);

  const grocery = useMemo(() => {
    const map = new Map();
    const addItems = (p) => MEALS.forEach((meal) => (p[meal] || []).forEach((item) => {
      const prev = map.get(item.food.id) || { name: item.food.name, grams: 0 };
      prev.grams += Number(item.grams) || 0;
      map.set(item.food.id, prev);
    }));
    addItems(plan);
    saved.forEach((s) => addItems(s.plan));
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [plan, saved]);

  const addFood = (food) => {
    setPlan((p) => ({ ...p, [addTo]: [...p[addTo], { food, grams: 100 }] }));
    setAddedId(food.id);
    clearTimeout(addedTimer.current);
    addedTimer.current = setTimeout(() => setAddedId(null), 1500);
  };
  const pickMealAndSearch = (meal) => {
    setAddTo(meal);
    const input = document.getElementById("food-search");
    if (input) { input.scrollIntoView({ behavior: "smooth", block: "center" }); input.focus({ preventScroll: true }); }
  };
  const setGrams = (meal, i, grams) => setPlan((p) => ({
    ...p, [meal]: p[meal].map((it, j) => (j === i ? { ...it, grams } : it)),
  }));
  const removeItem = (meal, i) => setPlan((p) => ({
    ...p, [meal]: p[meal].filter((_, j) => j !== i),
  }));
  const applySuggestedTarget = () => {
    const w = Number(weight);
    if (w > 0) setProteinTarget(Math.round(w * GOALS[goal].perKg));
  };
  const savePlan = () => {
    if (!saveName.trim()) return;
    setSaved((s) => [...s.filter((x) => x.name !== saveName.trim()),
                     { name: saveName.trim(), plan }]);
  };

  const pct = proteinTarget > 0 ? Math.min(100, (day.protein / proteinTarget) * 100) : 0;
  const remaining = Math.max(0, proteinTarget - day.protein);

  return (
    <div className="wrap">
      <div className={`sticky-bar${scrolled ? " show" : ""}`} aria-hidden={!scrolled}>
        <img src="/logo.svg" alt="" width="30" height="30" />
        <b>DailyMeal</b>
        <div className="sticky-progress" aria-hidden="true">
          <div style={{ transform: `scaleX(${pct / 100})` }} />
        </div>
        <span>{fmt(day.protein)} / {fmt(proteinTarget)} g protein · <Bn>প্রোটিন</Bn></span>
      </div>

      <header className="top hero">
        <svg className="hero-rings" viewBox="0 0 320 320" aria-hidden="true">
          <circle cx="160" cy="160" r="150" />
          <circle cx="160" cy="160" r="118" />
          <circle cx="160" cy="160" r="86" />
          <circle cx="160" cy="160" r="54" />
        </svg>
        <div className="hero-main">
          <span className="hero-logo"><img src="/logo.svg" alt="" width="72" height="72" /></span>
          <div>
            <h1>DailyMeal</h1>
            <p>Build your own meal plan. <Bn>নিজের খাবারের পরিকল্পনা নিজেই বানাও। খাবার খুঁজো, গ্রাম বসাও, প্রোটিন যোগ হতে দেখো।</Bn></p>
          </div>
        </div>
        <span className="badge" role="status">
          {apiLive === null ? "Checking food data… · তথ্য দেখছি"
            : apiLive ? "Live food data, our own API · নিজেদের API থেকে লাইভ তথ্য"
            : "Offline data, common foods only · অফলাইন তথ্য, সাধারণ খাবার"}
        </span>
      </header>

      <div className="grid">
        <section className="card" aria-labelledby="today-h">
          <h2 id="today-h"><Icon d={ICONS.target} /> Today · <Bn>আজ</Bn></h2>
          <p className="hint">Your plate fills as protein adds up. <Bn>প্রোটিন যোগ হলেই থালা ভরতে থাকে।</Bn></p>
          <div className="today-body">
            <PlateRing pct={pct} protein={day.protein} target={proteinTarget} />
            <div className="today-side">
              <p className="status today-status">{remaining > 0
                ? `${fmt(remaining)} g protein to go · আরও প্রোটিন বাকি।`
                : "Protein target reached for today · আজকের প্রোটিনের লক্ষ্য পূরণ হয়েছে।"}</p>
              <div className="totals">
                <div className="total"><Icon d={ICONS.flame} /><b>{fmt(day.calories)}</b><span>calories · <Bn>ক্যালরি</Bn></span></div>
                <div className="total"><Icon d={ICONS.egg} /><b>{fmt(day.protein)} g</b><span>protein · <Bn>প্রোটিন</Bn></span></div>
                <div className="total"><Icon d={ICONS.wheat} /><b>{fmt(day.carbs)} g</b><span>carbs · <Bn>শর্করা</Bn></span></div>
                <div className="total"><Icon d={ICONS.droplet} /><b>{fmt(day.fat)} g</b><span>fat · <Bn>চর্বি</Bn></span></div>
              </div>
            </div>
          </div>
        </section>

        <section className="card" aria-labelledby="target-h">
          <h2 id="target-h"><Icon d={ICONS.plate} /> Your target · <Bn>তোমার লক্ষ্য</Bn></h2>
          <p className="hint">A simple starting point from your weight and goal. Change the target any time. <Bn>ওজন আর লক্ষ্য থেকে সহজ হিসাব, যেকোনো সময় বদলাতে পারো।</Bn></p>
          <div className="row">
            <label className="field"><span>Weight (kg) · <Bn>ওজন (কেজি)</Bn></span>
              <input type="number" min="20" max="400" value={weight}
                onChange={(e) => setWeight(e.target.value)} />
            </label>
            <label className="field"><span>Goal · <Bn>লক্ষ্য</Bn></span>
              <select value={goal} onChange={(e) => setGoal(e.target.value)}>
                {Object.entries(GOALS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </label>
          </div>
          <div className="row">
            <label className="field"><span>Daily protein target (g) · <Bn>প্রতিদিনের প্রোটিন লক্ষ্য (গ্রাম)</Bn></span>
              <input type="number" min="0" max="500" value={proteinTarget}
                onChange={(e) => setProteinTarget(Number(e.target.value))} />
            </label>
            <div className="field">
              <span style={{ display: "block", marginBottom: 5, fontWeight: "bold" }}>Suggested · <Bn>প্রস্তাবিত</Bn></span>
              <button type="button" className="btn ghost" onClick={applySuggestedTarget}>
                Use · <Bn>ব্যবহার করো</Bn> {Math.round((Number(weight) || 0) * GOALS[goal].perKg)} g ({GOALS[goal].perKg} g per kg)
              </button>
            </div>
          </div>
        </section>

        <section className="card wide" aria-labelledby="search-h">
          <h2 id="search-h"><Icon d={ICONS.search} /> Find food · <Bn>খাবার খুঁজো</Bn></h2>
          <p className="hint">Values are per 100 g. Pick a meal, then add foods to it. <Bn>মান প্রতি ১০০ গ্রামে। বাংলায়ও খুঁজতে পারো — যেমন ডিম, মুরগি, ডাল, ভাত।</Bn></p>
          <div className="filters">
            <label className="field"><span>Search · <Bn>খুঁজুন</Bn></span>
              <input id="food-search" type="search" placeholder="ডিম, মুরগি, ডাল বা chicken breast লিখুন…"
                value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            <label className="field"><span>Add to meal · <Bn>কোন বেলায় যোগ করবে</Bn></span>
              <select value={addTo} onChange={(e) => setAddTo(e.target.value)}>
                {MEALS.map((m) => <option key={m} value={m}>{m} · {MEAL_BN[m]}</option>)}
              </select>
            </label>
            <label className="field"><span>Sort · <Bn>সাজানো</Bn></span>
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="relevance">Best match · সেরা মিল</option>
                <option value="protein_desc">Most protein · বেশি প্রোটিন আগে</option>
                <option value="calories_asc">Fewest calories · কম ক্যালরি আগে</option>
              </select>
            </label>
            <label className="field"><span>Minimum protein (g per 100 g) · <Bn>সর্বনিম্ন প্রোটিন</Bn></span>
              <input type="number" min="0" max="100" value={minProtein}
                onChange={(e) => setMinProtein(Number(e.target.value))} />
            </label>
            <label className="field"><span>Category · <Bn>ধরন</Bn></span>
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">All categories · সব ধরন</option>
                {categories.map((c) => <option key={c} value={c}>{banglaCategory(c) ? `${c} · ${banglaCategory(c)}` : c}</option>)}
              </select>
            </label>
          </div>
          {searchState === "loading" && <p className="status">Searching… · <Bn>খুঁজছি…</Bn></p>}
          {searchState === "error" && <p className="status error">Food search is not available right now. <Bn>এখন খাবার খোঁজা যাচ্ছে না, তবে সংরক্ষিত পরিকল্পনা চলবে।</Bn></p>}
          {searchState === "idle" && results.length === 0 && (
            <p className="status">No food matches that search. <Bn>এই নামে খাবার মেলেনি, ছোট শব্দ দিয়ে চেষ্টা করো।</Bn>{apiLive ? "" : " Offline data only holds common foods."}</p>
          )}
          {results.length > 0 && (
            <>
              <p className="status">{resultTotal.toLocaleString()} foods found · <Bn>খাবার পাওয়া গেছে</Bn>. Showing {results.length}.</p>
              <ul className="results">
                {results.map((food) => {
                  const high = (food.protein_g ?? 0) >= 20;
                  const added = addedId === food.id;
                  return (
                  <li key={food.id} className="result-card">
                    <div className="food-name">
                      <FoodName name={food.name} />
                      <small>{banglaCategory(food.category) || food.category}, {fmt(food.calories_kcal)} cal (ক্যালরি), {fmt(food.carbs_g)} g carbs (শর্করা), {fmt(food.fat_g)} g fat (চর্বি)</small>
                    </div>
                    <div className="result-foot">
                      <span className={`protein-badge${high ? " high" : ""}`}>
                        {fmt(food.protein_g)} g protein · <Bn>প্রোটিন</Bn>{high ? <> · <Bn>বেশি প্রোটিন</Bn></> : null}
                      </span>
                      <button type="button" className={`btn small${added ? " added" : ""}`} onClick={() => addFood(food)}
                        aria-label={`Add ${food.name} to ${addTo}`}>
                        {added ? <><Icon d={ICONS.check} /> Added · <Bn>যোগ হয়েছে</Bn></>
                          : <>Add · <Bn>যোগ করুন</Bn></>}
                      </button>
                    </div>
                  </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>

        <div className="wide meals">
          {MEALS.map((meal) => (
            <section className="card" key={meal} aria-labelledby={`meal-${meal}`}>
              <div className="meal-head">
                <h2 id={`meal-${meal}`}><span className="meal-icon"><Icon d={ICONS[MEAL_ICONS[meal]]} /></span> {meal} · <Bn>{MEAL_BN[meal]}</Bn></h2>
                <span className="sum">{fmt(mealTotals[meal].protein)} g protein, {fmt(mealTotals[meal].calories)} cal</span>
              </div>
              <div className="meal-progress" aria-hidden="true"
                title={`${meal} protein share of daily target`}>
                <div style={{ transform: `scaleX(${proteinTarget > 0 ? Math.min(1, mealTotals[meal].protein / proteinTarget) : 0})` }} />
              </div>
              {plan[meal].length === 0 ? (
                <div className="empty">
                  <span className="empty-icon"><Icon d={ICONS[MEAL_ICONS[meal]]} /></span>
                  <p>Nothing here yet. <Bn>এখানে এখনো কিছু নেই।</Bn></p>
                  <button type="button" className="btn small ghost" onClick={() => pickMealAndSearch(meal)}>
                    <Icon d={ICONS.plus} /> Add food · <Bn>খাবার যোগ করো</Bn>
                  </button>
                </div>
              ) : (
                <ul className="items">
                  {plan[meal].map((item, i) => {
                    const n = nutritionFor(item.food, Number(item.grams) || 0);
                    return (
                      <li key={`${item.food.id}-${i}`}>
                        <div className="food-name">
                          <FoodName name={item.food.name} />
                          <small>{fmt(n.protein)} g protein (প্রোটিন), {fmt(n.calories)} cal (ক্যালরি)</small>
                        </div>
                        <label>
                          <span className="sr-only" style={{ position: "absolute", left: "-9999px" }}>Grams of {item.food.name}</span>
                          <input className="grams" type="number" min="1" max="5000" value={item.grams}
                            onChange={(e) => setGrams(meal, i, e.target.value)} />
                        </label>
                        <span aria-hidden="true">g</span>
                        <button type="button" className="icon-btn" onClick={() => removeItem(meal, i)}
                          aria-label={`Remove ${item.food.name} from ${meal}`}>
                          <Icon d={ICONS.trash} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ))}
        </div>

        <section className="card" aria-labelledby="week-h">
          <h2 id="week-h"><Icon d={ICONS.calendar} /> Week plan · <Bn>সাপ্তাহিক পরিকল্পনা</Bn></h2>
          <p className="hint">Save today as a named day, then load it back whenever you like. Plans stay in this browser. <Bn>আজকের পরিকল্পনা নাম দিয়ে রাখো, পরে আবার খুলতে পারবে।</Bn></p>
          <div className="row">
            <label className="field"><span>Day name · <Bn>দিনের নাম</Bn></span>
              <input type="text" value={saveName} onChange={(e) => setSaveName(e.target.value)} />
            </label>
            <div className="field">
              <span style={{ display: "block", marginBottom: 5, fontWeight: "bold" }}>Save · <Bn>সংরক্ষণ</Bn></span>
              <button type="button" className="btn" onClick={savePlan}>Save today as {saveName || "…"} · <Bn>সংরক্ষণ করো</Bn></button>
            </div>
          </div>
          {saved.length === 0 ? (
            <p className="empty">No saved days yet. <Bn>এখনো কোনো দিন সংরক্ষিত নেই।</Bn></p>
          ) : (
            <ul className="saved">
              {saved.map((s) => {
                const protein = MEALS.reduce((acc, meal) =>
                  acc + (s.plan[meal] || []).reduce((a, it) =>
                    a + nutritionFor(it.food, Number(it.grams) || 0).protein, 0), 0);
                return (
                  <li key={s.name}>
                    <div className="food-name"><b>{s.name}</b><small>{fmt(protein)} g protein (প্রোটিন)</small></div>
                    <button type="button" className="btn small ghost" onClick={() => setPlan(s.plan)}>Load · <Bn>খুলো</Bn></button>
                    <button type="button" className="icon-btn" aria-label={`Delete saved day ${s.name}`}
                      onClick={() => setSaved((all) => all.filter((x) => x.name !== s.name))}>
                      <Icon d={ICONS.trash} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card" aria-labelledby="grocery-h">
          <h2 id="grocery-h"><Icon d={ICONS.basket} /> Grocery list · <Bn>বাজারের তালিকা</Bn></h2>
          <p className="hint">Everything in today plus your saved days, added together. <Bn>আজ আর সংরক্ষিত দিনের সব খাবার একসাথে।</Bn></p>
          {grocery.length === 0 ? (
            <p className="empty">Add food to a meal and your list will appear here. <Bn>খাবার যোগ করলেই তালিকা এখানে আসবে।</Bn></p>
          ) : (
            <ul className="grocery">
              {grocery.map((g) => (
                <li key={g.name}>
                  <div className="food-name"><FoodName name={g.name} /></div>
                  <span>{fmt(g.grams)} g</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <footer>
        <p>Food values come from USDA FoodData Central (SR Legacy), imported into DailyMeal's own
        database, so searching never calls an outside service. DailyMeal helps you plan meals;
        it is not medical advice. For a health condition, talk to a doctor or dietitian.{" "}
        <Bn>খাবারের মান USDA থেকে নেওয়া, নিজেদের ডাটাবেসে রাখা। এটি চিকিৎসার পরামর্শ নয়।</Bn></p>
        <p>Made by Sajed Rahman</p>
      </footer>
    </div>
  );
}
