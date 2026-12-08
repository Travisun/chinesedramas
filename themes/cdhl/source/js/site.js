/* Site JS — mobile hamburger menu */
(function () {
  var btn = document.querySelector(".nav-toggle");
  var menu = document.getElementById("mobile-menu");
  if (!btn || !menu) return;

  function setOpen(open) {
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    btn.classList.toggle("open", open);
    if (open) menu.removeAttribute("hidden");
    else menu.setAttribute("hidden", "");
    document.body.classList.toggle("menu-locked", open);
  }

  btn.addEventListener("click", function () {
    setOpen(menu.hasAttribute("hidden"));
  });

  menu.addEventListener("click", function (e) {
    if (e.target.closest("a")) setOpen(false);
  });

  document.addEventListener("click", function (e) {
    if (!menu.hasAttribute("hidden") && !e.target.closest(".mobile-menu") && !e.target.closest(".nav-toggle")) {
      setOpen(false);
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !menu.hasAttribute("hidden")) setOpen(false);
  });

  // Close the menu if resizing back to desktop
  window.addEventListener("resize", function () {
    if (window.innerWidth > 768 && !menu.hasAttribute("hidden")) setOpen(false);
  });
})();
