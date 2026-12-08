(function () {
  const nav = document.querySelector(".category-posts");
  const rows = Array.from(nav.querySelectorAll(".category-posts__list li"));
  const size = Number(nav.dataset.pageSize);
  const lastPage = Math.ceil(rows.length / size) - 1;
  const controls = nav.querySelector(".category-posts__controls");
  const previous = controls.querySelector("[data-prev]");
  const next = controls.querySelector("[data-next]");
  const status = controls.querySelector('[role="status"]');
  let page = Math.floor(rows.findIndex(row => !row.hidden) / size);

  function showPage(index) {
    page = index;
    rows.forEach((row, i) => {
      row.hidden = Math.floor(i / size) !== page;
    });
    previous.disabled = page === 0;
    next.disabled = page === lastPage;
    status.textContent = "전체 " + (lastPage + 1) + "쪽 중 " + (page + 1) + "쪽";
  }

  previous.addEventListener("click", () => {
    showPage(page - 1);
    if (previous.disabled) next.focus();
  });
  next.addEventListener("click", () => {
    showPage(page + 1);
    if (next.disabled) previous.focus();
  });
  showPage(page);
  controls.hidden = false;
})();
