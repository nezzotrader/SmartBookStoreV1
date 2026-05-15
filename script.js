const state = {
  allBooks: [],
  visibleBooks: [],
  activeBookId: null,
  cart: JSON.parse(localStorage.getItem("smartBookStoreCart") || "[]")
};

const elements = {
  popularCategoryGrid: document.querySelector("#popularCategoryGrid"),
  categoryChips: document.querySelector("#categoryChips"),
  categoryOverview: document.querySelector("#categoryOverview"),
  activeCategoryPanel: document.querySelector("#activeCategoryPanel"),
  activeCategoryTitle: document.querySelector("#activeCategoryTitle"),
  activeCategorySummary: document.querySelector("#activeCategorySummary"),
  trendingGrid: document.querySelector("#trendingGrid"),
  advancedFilters: document.querySelector("#advancedFilters"),
  clearCategoryButton: document.querySelector("#clearCategoryButton"),
  searchInput: document.querySelector("#searchInput"),
  heroSearchInput: document.querySelector("#heroSearchInput"),
  heroSearchForm: document.querySelector("#heroSearchForm"),
  categoryFilter: document.querySelector("#categoryFilter"),
  sortSelect: document.querySelector("#sortSelect"),
  priceFilter: document.querySelector("#priceFilter"),
  ratingFilter: document.querySelector("#ratingFilter"),
  apiButton: document.querySelector("#apiButton"),
  apiButtonFallback: document.querySelector("#apiButtonFallback"),
  bookGrid: document.querySelector("#bookGrid"),
  recommendationGrid: document.querySelector("#recommendationGrid"),
  resultCount: document.querySelector("#resultCount"),
  statusMessage: document.querySelector("#statusMessage"),
  dialog: document.querySelector("#bookDialog"),
  dialogContent: document.querySelector("#dialogContent"),
  dialogClose: document.querySelector("#dialogClose"),
  cartButton: document.querySelector("#cartButton"),
  cartCount: document.querySelector("#cartCount"),
  cartDialog: document.querySelector("#cartDialog"),
  cartDialogClose: document.querySelector("#cartDialogClose"),
  cartItems: document.querySelector("#cartItems"),
  cartTotal: document.querySelector("#cartTotal"),
  checkoutButton: document.querySelector("#checkoutButton"),
  checkoutMessage: document.querySelector("#checkoutMessage")
};

const categoryThemes = {
  Manga: "manga fights, fresh volumes, and collector picks",
  Comics: "superhero runs, bold art, and comic-shop favourites",
  Manhwa: "webtoon-style action, power fantasy, and page-turning arcs",
  "Graphic Novel": "visual stories, illustrated series, and family favourites",
  Fantasy: "dragons, magic, quests, and high-stakes worlds",
  Fiction: "popular novels, character stories, and modern favourites",
  Technology: "coding craft, software design, and developer growth"
};

async function loadLocalBooks() {
  setStatus("Loading local JSON data...");
  try {
    const response = await fetch("data/books.json");
    if (!response.ok) {
      throw new Error("Local JSON file could not be loaded.");
    }

    const books = await response.json();
    state.allBooks = books;
    syncCartWithBooks();
    populateCategories(books);
    applyFilters();
    renderRecommendations();
    renderCart();
    setStatus("Local JSON data loaded successfully.");
  } catch (error) {
    setStatus(error.message);
  }
}

function getCategories() {
  return [...new Set(state.allBooks.map((book) => book.category))].sort();
}

function getCategoryBooks(category) {
  return state.allBooks.filter((book) => book.category === category);
}

function getTrendingBooks(books, limit = 4) {
  return [...books]
    .sort((first, second) => second.featured - first.featured || second.rating - first.rating)
    .slice(0, limit);
}

function populateCategories() {
  const categories = getCategories();
  elements.categoryFilter.innerHTML = '<option value="all">All categories</option>';

  categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    elements.categoryFilter.appendChild(option);
  });

  renderCategoryChips(categories);
  renderPopularCategories(categories);
}

function renderCategoryChips(categories) {
  elements.categoryChips.innerHTML = "";

  const allButton = document.createElement("button");
  allButton.type = "button";
  allButton.className = "category-chip";
  allButton.dataset.action = "select-category";
  allButton.dataset.category = "all";
  allButton.textContent = "All";
  elements.categoryChips.appendChild(allButton);

  categories.forEach((category) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "category-chip";
    button.dataset.action = "select-category";
    button.dataset.category = category;
    button.textContent = category;
    elements.categoryChips.appendChild(button);
  });
}

function renderPopularCategories(categories) {
  const priority = ["Manga", "Comics", "Graphic Novel", "Manhwa", "Fantasy", "Fiction"];
  const popularCategories = priority
    .filter((category) => categories.includes(category))
    .concat(categories.filter((category) => !priority.includes(category)))
    .slice(0, 6);

  elements.popularCategoryGrid.innerHTML = popularCategories.map((category) => {
    const books = getCategoryBooks(category);
    const topBook = getTrendingBooks(books, 1)[0];
    return `
      <button class="popular-category-card" type="button" data-action="select-category" data-category="${escapeHtml(category)}">
        <span>${books.length} books</span>
        <strong>${escapeHtml(category)}</strong>
        <small>${topBook ? `Trending: ${escapeHtml(topBook.title)}` : "Explore books"}</small>
      </button>
    `;
  }).join("");
}

function applyFilters() {
  const selectedCategory = elements.categoryFilter.value;
  updateActiveCategoryChips(selectedCategory);

  if (selectedCategory === "all") {
    renderCategoryOverview();
    return;
  }

  renderSelectedCategory(selectedCategory);
}

function updateActiveCategoryChips(selectedCategory) {
  document.querySelectorAll(".category-chip").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.category === selectedCategory);
  });
}

function renderCategoryOverview() {
  const categories = getCategories();
  elements.activeCategoryPanel.hidden = true;
  elements.categoryOverview.hidden = false;
  elements.advancedFilters.hidden = true;
  elements.resultCount.textContent = `${categories.length} categories available`;

  elements.categoryOverview.innerHTML = categories.map((category) => {
    const books = getCategoryBooks(category);
    const trending = getTrendingBooks(books, 3);
    const averageRating = getAverageRating(books);
    const previewCovers = trending.map(renderMiniCover).join("");

    return `
      <article class="category-discovery-card">
        <div class="category-card-copy">
          <span class="tag">${books.length} books</span>
          <h3>${escapeHtml(category)}</h3>
          <p>${escapeHtml(categoryThemes[category] || "Browse curated books, trending titles, and API results in this category.")}</p>
          <strong>${averageRating.toFixed(1)} average rating</strong>
          <button class="details-button" type="button" data-action="select-category" data-category="${escapeHtml(category)}">Explore ${escapeHtml(category)}</button>
        </div>
        <div class="category-cover-stack" aria-hidden="true">
          ${previewCovers}
        </div>
      </article>
    `;
  }).join("");
}

function renderSelectedCategory(category) {
  const query = elements.searchInput.value.trim().toLowerCase();
  const sortMode = elements.sortSelect.value;
  const priceMode = elements.priceFilter.value;
  const ratingMode = elements.ratingFilter.value;
  const categoryBooks = getCategoryBooks(category);

  let filteredBooks = categoryBooks.filter((book) => {
    const searchableText = `${book.title} ${book.author} ${book.category}`.toLowerCase();
    return searchableText.includes(query) && matchesPrice(book, priceMode) && matchesRating(book, ratingMode);
  });

  filteredBooks = sortBooks(filteredBooks, sortMode);
  state.visibleBooks = filteredBooks;

  elements.categoryOverview.hidden = true;
  elements.activeCategoryPanel.hidden = false;
  elements.advancedFilters.hidden = false;
  elements.activeCategoryTitle.textContent = category;
  elements.activeCategorySummary.textContent = `${categoryBooks.length} books available. ${categoryThemes[category] || "Browse trending titles, filter by price or rating, and add books to your cart."}`;
  elements.resultCount.textContent = `${filteredBooks.length} ${category} book${filteredBooks.length === 1 ? "" : "s"} found`;

  renderTrending(categoryBooks);
  renderBooks(filteredBooks);
}

function matchesPrice(book, priceMode) {
  if (priceMode === "under40") {
    return book.price < 40;
  }

  if (priceMode === "40to70") {
    return book.price >= 40 && book.price <= 70;
  }

  if (priceMode === "over70") {
    return book.price > 70;
  }

  return true;
}

function matchesRating(book, ratingMode) {
  return ratingMode === "all" || book.rating >= Number(ratingMode);
}

function sortBooks(books, sortMode) {
  return [...books].sort((first, second) => {
    if (sortMode === "title") {
      return first.title.localeCompare(second.title);
    }

    if (sortMode === "priceLow") {
      return first.price - second.price;
    }

    if (sortMode === "priceHigh") {
      return second.price - first.price;
    }

    if (sortMode === "rating") {
      return second.rating - first.rating;
    }

    return second.featured - first.featured || second.rating - first.rating;
  });
}

function renderTrending(books) {
  const trendingBooks = getTrendingBooks(books, 4);
  elements.trendingGrid.innerHTML = trendingBooks.map((book) => `
    <article class="trending-card">
      ${renderCover(book)}
      <div>
        <span class="tag">${book.rating.toFixed(1)} / 5</span>
        <h3>${escapeHtml(book.title)}</h3>
        <p class="meta">by ${escapeHtml(book.author)}</p>
        <button class="add-cart-button" type="button" data-action="add-cart" data-book-id="${book.id}">Add to Cart</button>
      </div>
    </article>
  `).join("");
}

function renderBooks(books) {
  elements.bookGrid.innerHTML = "";

  if (books.length === 0) {
    elements.bookGrid.innerHTML = '<p class="meta">No books match your filters. Try another keyword, price, or rating.</p>';
    return;
  }

  const fragment = document.createDocumentFragment();

  books.forEach((book) => {
    const article = document.createElement("article");
    article.className = "book-card";
    article.innerHTML = `
      ${renderCover(book)}
      <div class="book-body">
        <span class="tag">${book.category}</span>
        <h3>${escapeHtml(book.title)}</h3>
        <p class="meta">by ${escapeHtml(book.author)}</p>
        <p class="description">${escapeHtml(book.description)}</p>
        <div class="book-footer">
          <span>RM ${book.price.toFixed(2)}</span>
          <span>${book.rating.toFixed(1)} / 5</span>
        </div>
        <div class="book-actions">
          <button class="details-button" type="button" data-action="details" data-book-id="${book.id}">Details</button>
          <button class="add-cart-button" type="button" data-action="add-cart" data-book-id="${book.id}">Add to Cart</button>
        </div>
      </div>
    `;
    fragment.appendChild(article);
  });

  elements.bookGrid.appendChild(fragment);
}

function renderRecommendations() {
  const recommendedBooks = getTrendingBooks(state.allBooks.filter((book) => book.featured), 4);

  elements.recommendationGrid.innerHTML = "";
  recommendedBooks.forEach((book) => {
    const card = document.createElement("article");
    card.className = "book-card";
    card.innerHTML = `
      ${renderCover(book)}
      <div class="book-body">
        <span class="tag">${book.category}</span>
        <h3>${escapeHtml(book.title)}</h3>
        <p class="meta">Recommended because it is highly rated.</p>
        <div class="book-footer">
          <span>RM ${book.price.toFixed(2)}</span>
          <button class="add-cart-button" type="button" data-action="add-cart" data-book-id="${book.id}">Add to Cart</button>
        </div>
      </div>
    `;
    elements.recommendationGrid.appendChild(card);
  });
}

function renderCover(book) {
  if (book.coverUrl) {
    return `<div class="book-cover"><img src="${book.coverUrl}" alt="Cover of ${escapeHtml(book.title)}"></div>`;
  }

  return `<div class="book-cover fallback-cover"><span>${escapeHtml(book.title)}</span></div>`;
}

function renderMiniCover(book) {
  if (book?.coverUrl) {
    return `<span class="mini-cover"><img src="${book.coverUrl}" alt=""></span>`;
  }

  return `<span class="mini-cover mini-cover-fallback">${escapeHtml(book?.title || "Book")}</span>`;
}

function getAverageRating(books) {
  if (books.length === 0) {
    return 0;
  }

  return books.reduce((total, book) => total + book.rating, 0) / books.length;
}

async function loadApiBooks() {
  const selectedCategory = elements.categoryFilter.value;
  const query = elements.searchInput.value.trim() || (selectedCategory === "all" ? "popular books" : selectedCategory);
  setStatus(`Searching Open Library API for "${query}"...`);
  setApiLoading(true);

  try {
    const response = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=10`);
    if (!response.ok) {
      throw new Error("Open Library API request failed.");
    }

    const data = await response.json();
    const apiBooks = data.docs.map((book) => normalizeApiBook(book, selectedCategory)).filter(Boolean);
    const localIds = new Set(state.allBooks.map((book) => book.id));
    const newBooks = apiBooks.filter((book) => !localIds.has(book.id));

    state.allBooks = [...state.allBooks, ...newBooks];
    syncCartWithBooks();
    populateCategories();
    elements.categoryFilter.value = selectedCategory;
    applyFilters();
    renderRecommendations();
    renderCart();
    setStatus(`${newBooks.length} API book${newBooks.length === 1 ? "" : "s"} added without refreshing the page.`);
  } catch (error) {
    setStatus(`${error.message} Showing existing local JSON books.`);
  } finally {
    setApiLoading(false);
  }
}

function setApiLoading(isLoading) {
  [elements.apiButton, elements.apiButtonFallback].forEach((button) => {
    button.disabled = isLoading;
    button.textContent = isLoading ? "Loading..." : button.id === "apiButton" ? "Load API Books" : "Load More From API";
  });
}

function normalizeApiBook(book, selectedCategory) {
  if (!book.title || !book.author_name?.length) {
    return null;
  }

  const coverUrl = book.cover_i
    ? `https://covers.openlibrary.org/b/id/${book.cover_i}-L.jpg`
    : "";

  return {
    id: `api-${book.key.replaceAll("/", "-")}`,
    title: book.title,
    author: book.author_name[0],
    category: selectedCategory === "all" ? book.subject?.[0] || "API Results" : selectedCategory,
    price: Number((25 + Math.random() * 45).toFixed(2)),
    rating: Number((3.7 + Math.random() * 1.2).toFixed(1)),
    featured: false,
    coverUrl,
    description: book.first_sentence?.[0] || "Book information retrieved dynamically from the Open Library API."
  };
}

function selectCategory(category) {
  elements.categoryFilter.value = category;
  if (category === "all") {
    elements.searchInput.value = "";
    elements.priceFilter.value = "all";
    elements.ratingFilter.value = "all";
  }

  document.querySelector("#books").scrollIntoView({ behavior: "smooth" });
  applyFilters();
}

function openBookDetails(bookId) {
  const book = state.allBooks.find((item) => item.id === bookId);
  if (!book) {
    return;
  }

  state.activeBookId = bookId;
  elements.dialogContent.innerHTML = `
    <div class="dialog-layout">
      ${renderCover(book)}
      <div>
        <h3>${escapeHtml(book.title)}</h3>
        <p class="meta">by ${escapeHtml(book.author)} - ${escapeHtml(book.category)}</p>
        <p>${escapeHtml(book.description)}</p>
        <p><strong>Price:</strong> RM ${book.price.toFixed(2)}</p>
        <p><strong>Rating:</strong> ${book.rating.toFixed(1)} / 5</p>
        <button class="add-cart-button" type="button" data-action="add-cart" data-book-id="${book.id}">Add to Cart</button>
      </div>
    </div>
  `;
  elements.dialog.showModal();
}

function addToCart(bookId) {
  const book = state.allBooks.find((item) => item.id === bookId);
  if (!book) {
    return;
  }

  const cartItem = state.cart.find((item) => item.id === bookId);
  if (cartItem) {
    cartItem.quantity += 1;
  } else {
    state.cart.push({ id: bookId, quantity: 1 });
  }

  saveCart();
  renderCart();
  setStatus(`${book.title} added to cart.`);
}

function updateCartQuantity(bookId, change) {
  const cartItem = state.cart.find((item) => item.id === bookId);
  if (!cartItem) {
    return;
  }

  cartItem.quantity += change;
  if (cartItem.quantity <= 0) {
    state.cart = state.cart.filter((item) => item.id !== bookId);
  }

  saveCart();
  renderCart();
}

function removeCartItem(bookId) {
  state.cart = state.cart.filter((item) => item.id !== bookId);
  saveCart();
  renderCart();
}

function syncCartWithBooks() {
  const bookIds = new Set(state.allBooks.map((book) => book.id));
  state.cart = state.cart.filter((item) => bookIds.has(item.id));
  saveCart();
}

function saveCart() {
  localStorage.setItem("smartBookStoreCart", JSON.stringify(state.cart));
}

function getCartDetails() {
  return state.cart
    .map((cartItem) => {
      const book = state.allBooks.find((item) => item.id === cartItem.id);
      return book ? { ...book, quantity: cartItem.quantity } : null;
    })
    .filter(Boolean);
}

function renderCart() {
  const cartBooks = getCartDetails();
  const totalItems = cartBooks.reduce((sum, book) => sum + book.quantity, 0);
  const totalPrice = cartBooks.reduce((sum, book) => sum + book.price * book.quantity, 0);

  elements.cartCount.textContent = totalItems;
  elements.cartTotal.textContent = `RM ${totalPrice.toFixed(2)}`;
  elements.checkoutButton.disabled = cartBooks.length === 0;

  if (cartBooks.length === 0) {
    elements.cartItems.innerHTML = '<p class="meta">Your cart is empty. Add a book when you are ready to buy.</p>';
    elements.checkoutMessage.textContent = "";
    return;
  }

  elements.cartItems.innerHTML = cartBooks.map((book) => `
    <article class="cart-item">
      <div>
        <h3>${escapeHtml(book.title)}</h3>
        <p class="meta">RM ${book.price.toFixed(2)} x ${book.quantity}</p>
      </div>
      <div class="quantity-controls" aria-label="Quantity controls for ${escapeHtml(book.title)}">
        <button type="button" data-action="decrease-cart" data-book-id="${book.id}" aria-label="Decrease quantity">-</button>
        <span>${book.quantity}</span>
        <button type="button" data-action="increase-cart" data-book-id="${book.id}" aria-label="Increase quantity">+</button>
        <button class="remove-button" type="button" data-action="remove-cart" data-book-id="${book.id}">Remove</button>
      </div>
    </article>
  `).join("");
}

function openCart() {
  renderCart();
  elements.checkoutMessage.textContent = "";
  elements.cartDialog.showModal();
}

function checkoutCart() {
  const cartBooks = getCartDetails();
  if (cartBooks.length === 0) {
    return;
  }

  state.cart = [];
  saveCart();
  renderCart();
  elements.checkoutMessage.textContent = "Checkout successful. Thank you for your order!";
  setStatus("Checkout completed successfully.");
}

function setStatus(message) {
  elements.statusMessage.textContent = message;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };
    return entities[character];
  });
}

elements.searchInput.addEventListener("input", applyFilters);
elements.categoryFilter.addEventListener("change", applyFilters);
elements.sortSelect.addEventListener("change", applyFilters);
elements.priceFilter.addEventListener("change", applyFilters);
elements.ratingFilter.addEventListener("change", applyFilters);
elements.apiButton.addEventListener("click", loadApiBooks);
elements.apiButtonFallback.addEventListener("click", loadApiBooks);
elements.clearCategoryButton.addEventListener("click", () => selectCategory("all"));

elements.heroSearchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  elements.searchInput.value = elements.heroSearchInput.value;
  if (elements.categoryFilter.value === "all") {
    const query = elements.heroSearchInput.value.trim().toLowerCase();
    const firstMatch = state.allBooks.find((book) => {
      const searchableText = `${book.title} ${book.author} ${book.category}`.toLowerCase();
      return searchableText.includes(query);
    });
    selectCategory(firstMatch?.category || getCategories()[0] || "all");
    return;
  }

  document.querySelector("#books").scrollIntoView({ behavior: "smooth" });
  applyFilters();
});

document.addEventListener("click", (event) => {
  const actionButton = event.target.closest("[data-action]");
  if (!actionButton) {
    return;
  }

  const { action, bookId, category } = actionButton.dataset;

  if (action === "select-category") {
    selectCategory(category);
  }

  if (action === "details") {
    openBookDetails(bookId);
  }

  if (action === "add-cart") {
    addToCart(bookId);
  }

  if (action === "increase-cart") {
    updateCartQuantity(bookId, 1);
  }

  if (action === "decrease-cart") {
    updateCartQuantity(bookId, -1);
  }

  if (action === "remove-cart") {
    removeCartItem(bookId);
  }
});

elements.dialogClose.addEventListener("click", () => {
  elements.dialog.close();
});

elements.cartButton.addEventListener("click", openCart);

elements.cartDialogClose.addEventListener("click", () => {
  elements.cartDialog.close();
});

elements.checkoutButton.addEventListener("click", checkoutCart);

loadLocalBooks();
