(() => {
  // The browser selects the GIF or still even without JavaScript.
  document.querySelectorAll(".hopt-figure [data-motion-toggle]").forEach(button => {
    const still = button.closest("figure").querySelector("picture source");
    const preference = window.matchMedia(still.media);
    let playing = !preference.matches;

    function updateLabel() {
      button.textContent = playing ? "Stop animation" : "Play animation";
    }

    button.addEventListener("click", () => {
      playing = !playing;
      still.media = playing ? "not all" : "all";
      updateLabel();
    });
    preference.addEventListener("change", () => {
      still.media = preference.media;
      playing = !preference.matches;
      updateLabel();
    });
    updateLabel();
    button.hidden = false;
  });

  const chart = document.querySelector(".hopt-results");
  if (!chart) return;
  const filters = chart.querySelector(".hopt-filters");
  const rows = Array.from(chart.querySelectorAll("details"));
  const status = chart.querySelector('[role="status"]');
  const active = { kind: "", harness: "" };
  filters.hidden = false;
  filters.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    const group = button.closest("[data-filter]");
    active[group.dataset.filter] = button.value;
    for (const option of group.querySelectorAll("button")) {
      option.setAttribute("aria-pressed", String(option === button));
    }
    let count = 0;
    for (const row of rows) {
      row.hidden = Object.entries(active).some(([field, value]) => value && row.dataset[field] !== value);
      if (!row.hidden) count++;
    }
    status.textContent = count
      ? count + (count === 1 ? " finding. " : " findings. ") + "Open a row for root cause details."
      : "No findings match both filters. Try All harnesses.";
  });
})();
