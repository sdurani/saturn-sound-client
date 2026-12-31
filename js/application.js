
// The header links open the shop on one of these views.
const shopViews = {
    all: { title: 'Shop all', category: '0' },
    new: { title: 'New in', category: '0' },
    vinyl: { title: 'Vinyl', category: '1' },
    cds: { title: 'CDs', category: '2' },
    accessories: { title: 'Accessories', category: '3' }
};

let currentPage = 'home';
let shopView = 'all';
let reopenLastPage = loadHome;
let openAfterSignIn = loadHome;

function setCurrentPage(page, reopen)
{
    currentPage = page;
    if (reopen) reopenLastPage = reopen;
    window.scrollTo({ top: 0, behavior: 'instant' });
    highlightCurrentPage();
}

function highlightCurrentPage()
{
    for (const link of document.querySelectorAll('header [data-page], header [data-view]'))
    {
        const { page, view } = link.dataset;
        const current = view ? currentPage === 'shop' && view === shopView : page === currentPage;
        link.classList.toggle('current', current);
    }
}

function showLoginForm(openNext = reopenLastPage)
{
    openAfterSignIn = openNext;
    openAccountPage('login');
}

function showRegisterForm()
{
    openAccountPage('register');
}

async function openAccountPage(page)
{
    setCurrentPage(page);
    const isCurrent = () => currentPage === page;
    const mounted = await templateBuilder.build(`${page}-form`, {}, 'main', null, isCurrent);
    if (!mounted && isCurrent())
    {
        showCatalogStatus(document.getElementById('main'), 'Could not open this page.', () => openAccountPage(page));
    }
}

function hideModalForm()
{
    templateBuilder.clear('login');
}

function login(event)
{
    const { username, password } = event.currentTarget.elements;

    return submitAccountForm(
        event,
        'Signing in…',
        () => userService.authenticate(username.value, password.value),
        error => {
            if (error.response?.status !== 401) return 'Sign-in is unavailable. Try again.';

            password.value = '';
            password.focus();
            return 'Incorrect username or password. Try again.';
        }
    );
}

function register(event)
{
    const { username, password, confirmPassword } = event.currentTarget.elements;
    const name = username.value.trim();
    let accountCreated = false;

    return submitAccountForm(
        event,
        'Creating account…',
        async () => {
            if (password.value !== confirmPassword.value) throw new Error('Passwords do not match.');

            await userService.register(name, password.value, confirmPassword.value);
            accountCreated = true;
            return userService.authenticate(name, password.value);
        },
        error => {
            if (accountCreated) return 'Your account was created, but sign-in failed. Use the Sign in link below.';
            if (password.value !== confirmPassword.value)
            {
                confirmPassword.focus();
                return error.message;
            }
            if (error.response?.status !== 400) return 'Could not create your account. Try again.';

            username.focus();
            return 'That username is already taken. Try another one.';
        }
    );
}

// Both account forms sign the shopper in, then open the page they wanted.
async function submitAccountForm(event, busyText, getUser, getErrorMessage)
{
    event.preventDefault();

    const form = event.currentTarget;
    const page = currentPage;
    const isCurrent = () => form.isConnected && currentPage === page;
    const errorMessage = form.querySelector('.form-error');
    const submit = form.querySelector('button[type="submit"]');
    if (submit.disabled) return;

    const submitText = submit.textContent;
    submit.disabled = true;
    submit.textContent = busyText;
    errorMessage.textContent = '';

    try
    {
        const user = await getUser();
        if (!isCurrent()) return;

        userService.startSession(user);
        openAfterSignIn();
    }
    catch (error)
    {
        if (isCurrent()) errorMessage.textContent = getErrorMessage(error);
    }
    finally
    {
        submit.disabled = false;
        submit.textContent = submitText;
    }
}

function showImageDetailForm(product, imageUrl)
{
    const imageDetail = {
        name: product,
        imageUrl: imageUrl
    };

    templateBuilder.build('image-detail', imageDetail, 'login', () => {
        document.querySelector('.image-preview .btn-close').focus();
    });
}

// A short confirmation that goes away on its own.
function showToast(message)
{
    const toast = document.getElementById('toast');
    clearTimeout(toast.hideTimer);
    toast.textContent = `✓ ${message}`;
    toast.classList.add('open');
    toast.hideTimer = setTimeout(() => {
        toast.classList.remove('open');
        toast.textContent = '';
    }, 2500);
}

function showLoading(target, fullPage = false, message = 'Finding your records')
{
    const loading = document.createElement('div');
    loading.className = 'loading-screen';
    loading.classList.toggle('full', fullPage);

    const saturn = document.createElement('img');
    saturn.src = './images/loading-saturn.svg';
    saturn.alt = '';
    const text = document.createElement('p');
    text.textContent = message;

    loading.append(saturn, text);
    target.replaceChildren(loading);
    return loading;
}

function showCatalogStatus(target, message, retry)
{
    const notice = document.createElement('div');
    notice.className = 'catalog-empty';
    const text = document.createElement('p');
    text.setAttribute('role', 'status');
    text.textContent = message;
    notice.appendChild(text);

    if (retry)
    {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn btn-outline-secondary';
        button.textContent = 'Retry';
        button.addEventListener('click', retry);
        notice.appendChild(button);
    }

    target.replaceChildren(notice);
    return notice;
}

async function loadHome()
{
    setCurrentPage('home', loadHome);
    const isCurrent = () => currentPage === 'home';
    const mounted = await templateBuilder.build('home', {}, 'main', null, isCurrent);
    if (mounted)
    {
        productService.loadNewest();
        productService.loadStaffPicks();
    }
    else if (isCurrent())
    {
        showCatalogStatus(document.getElementById('main'), 'Could not open the home page.', loadHome);
    }
}

async function loadShop(view = 'all', { keepSearch = false } = {})
{
    shopView = view;
    if (!keepSearch)
    {
        clearSearch();
        productService.sortOrder = 'newest';
    }

    const reopen = () => loadShop(shopView, { keepSearch: true });
    setCurrentPage('shop', reopen);
    const main = document.getElementById('main');
    const loading = showLoading(main, true);

    const mounted = await templateBuilder.build('shop', {}, 'main', null, () => loading.isConnected);
    if (!mounted)
    {
        if (loading.isConnected) showCatalogStatus(main, 'Could not open the catalog.', reopen);
        return;
    }

    const { category } = shopViews[shopView];
    productService.resetFilters();
    productService.addCategoryFilter(category);
    showShopTitle();
    document.getElementById('sort-select').value = productService.sortOrder;

    // The genre and color menus list every product, not only the current view.
    const categorySelect = document.getElementById('category-select');
    const categoriesRequest = categoryService.getAllCategories(categories => loadCategories(categorySelect, categories));
    Promise.all([categoriesRequest, productService.getAllProducts()])
        .then(([categories, products]) => {
            if (!categorySelect.isConnected || !categories) return;

            categorySelect.value = category;
            loadGenreAndColorFilters(products, categories, category);
            categorySelect.disabled = false;
        })
        .catch(error => console.log(error));

    productService.search(true);
}

function showShopTitle()
{
    document.getElementById('shop-title').textContent = shopViews[shopView].title;
    highlightCurrentPage();
}

function clearSearch()
{
    productService.searchText = '';
    const input = document.getElementById('search-text');
    if (input) input.value = '';
}

function showProduct(productId)
{
    setCurrentPage('product', () => showProduct(productId));
    productService.loadProduct(productId);
}

function editProfile()
{
    setCurrentPage('profile');
    profileService.loadProfile();
}

async function saveProfile(event)
{
    event.preventDefault();

    const form = event.currentTarget;
    const errorMessage = form.querySelector('.form-error');
    const submit = form.querySelector('button[type="submit"]');
    if (submit.disabled) return;

    const setButton = (text, saved = false) => {
        submit.textContent = text;
        submit.classList.toggle('added', saved);
    };

    clearTimeout(submit.savedTimer);
    const hadFocus = document.activeElement === submit;
    submit.disabled = true;
    setButton('Saving…');
    errorMessage.textContent = '';

    try
    {
        await profileService.updateProfile(Object.fromEntries(new FormData(form)));
        setButton('Saved ✓', true);
        submit.savedTimer = setTimeout(() => setButton('Save changes'), 2000);
    }
    catch
    {
        setButton('Save changes');
        errorMessage.textContent = 'Could not save your profile. Try again.';
    }
    finally
    {
        submit.disabled = false;
        // Disabling a button drops its keyboard focus, so give it back.
        if (hadFocus && document.activeElement === document.body) submit.focus();
    }
}

function showCart()
{
    setCurrentPage('cart');
    cartService.loadCartPage();
}

function showOrders()
{
    setCurrentPage('orders');
    ordersService.loadOrders();
}

function setSearchText(control)
{
    productService.setSearchText(control.value);
    if (currentPage !== 'shop' && control.value.trim()) loadShop('all', { keepSearch: true });
}

function submitSearch(event)
{
    event.preventDefault();
    if (currentPage !== 'shop') loadShop('all', { keepSearch: true });
}

function setCategory(control)
{
    shopView = Object.keys(shopViews).find(view => view !== 'new' && shopViews[view].category === control.value) ?? 'all';
    showShopTitle();
    productService.addCategoryFilter(control.value);
    productService.addSubcategoryFilter(updateSubcategoryControls(control.value));
    productService.search();

}

function setSubcategory(control)
{
    const otherId = control.id === 'color-select' ? 'subcategory-select' : 'color-select';
    const other = document.getElementById(otherId);
    if (control.value) other.value = '';
    productService.addSubcategoryFilter(control.value || other.value);
    productService.search();

}

function setSort(control)
{
    productService.setSortOrder(control.value);
}

function setPriceRange(control)
{
    // Option values look like "25-49.99". A missing side means no limit.
    const [minPrice, maxPrice = ''] = control.value.split('-');
    productService.addMinPriceFilter(minPrice);
    productService.addMaxPriceFilter(maxPrice);
    productService.search();
}

document.addEventListener('keydown', event => {
    if (event.key === 'Escape') hideModalForm();
});

document.addEventListener('DOMContentLoaded', () => {

    loadHome();
});
