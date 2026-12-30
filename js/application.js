
let currentPage = 'home';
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
    for (const link of document.querySelectorAll('header [data-page]'))
    {
        link.classList.toggle('current', link.dataset.page === currentPage);
    }
}

async function showLoginForm(openNext = reopenLastPage)
{
    openAfterSignIn = openNext;
    setCurrentPage('login');
    const isCurrent = () => currentPage === 'login';
    const mounted = await templateBuilder.build('login-form', {}, 'main', null, isCurrent);
    if (!mounted && isCurrent())
    {
        showCatalogStatus(document.getElementById('main'), 'Could not open the sign-in page.', () => showLoginForm(openNext));
    }
}

function hideModalForm()
{
    templateBuilder.clear('login');
}

async function login(event)
{
    event.preventDefault();

    const form = event.currentTarget;
    const submit = form.querySelector('button[type="submit"]');
    if (submit.disabled) return;

    const isCurrent = () => form.isConnected && currentPage === 'login';
    const errorMessage = form.querySelector('#login-error');
    const username = form.elements.username.value;
    const password = form.elements.password.value;
    submit.disabled = true;
    submit.textContent = 'Signing in…';
    errorMessage.textContent = '';

    try
    {
        const user = await userService.authenticate(username, password);
        if (!isCurrent()) return;

        userService.startSession(user);
        openAfterSignIn();
    }
    catch (error)
    {
        if (!isCurrent()) return;

        if (error.response?.status === 401)
        {
            errorMessage.textContent = 'Incorrect username or password. Try again.';
            form.elements.password.value = '';
            form.elements.password.focus();
        }
        else
        {
            errorMessage.textContent = 'Sign-in is unavailable. Try again.';
        }
    }
    finally
    {
        submit.disabled = false;
        submit.textContent = 'Sign in';
    }
}

function showImageDetailForm(product, imageUrl)
{
    const imageDetail = {
        name: product,
        imageUrl: imageUrl
    };

    templateBuilder.build('image-detail',imageDetail,'login')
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
        productService.loadFeatured();
    }
    else if (isCurrent())
    {
        showCatalogStatus(document.getElementById('main'), 'Could not open the home page.', loadHome);
    }
}

async function loadShop()
{
    setCurrentPage('shop', loadShop);
    const main = document.getElementById('main');
    const loading = showCatalogStatus(main, 'Loading catalog…');

    const mounted = await templateBuilder.build('shop', {}, 'main', null, () => loading.isConnected);
    if (!mounted)
    {
        if (loading.isConnected) showCatalogStatus(main, 'Could not open the catalog.', loadShop);
        return;
    }

    productService.resetFilters();
    const categorySelect = document.getElementById('category-select');
    const categoriesRequest = categoryService.getAllCategories(categories => loadCategories(categorySelect, categories));
    productService.search(products => {
        if (!categorySelect.isConnected) return;
        categoriesRequest.then(categories => {
            if (categorySelect.isConnected && categories)
            {
                loadGenreAndColorFilters(products, categories, categorySelect.value);
                categorySelect.disabled = false;
            }
        });
    });
}

function showProduct(productId)
{
    setCurrentPage('product', () => showProduct(productId));
    productService.loadProduct(productId);
}

function editProfile()
{
    profileService.loadProfile();
}

function saveProfile()
{
    const firstName = document.getElementById("firstName").value;
    const lastName = document.getElementById("lastName").value;
    const phone = document.getElementById("phone").value;
    const email = document.getElementById("email").value;
    const address = document.getElementById("address").value;
    const city = document.getElementById("city").value;
    const state = document.getElementById("state").value;
    const zip = document.getElementById("zip").value;

    const profile = {
        firstName,
        lastName,
        phone,
        email,
        address,
        city,
        state,
        zip
    };

    profileService.updateProfile(profile);
}

function showCart()
{
    setCurrentPage('cart');
    cartService.loadCartPage();
}

function clearCart()
{
    cartService.clearCart();
    cartService.loadCartPage();
}

function setSearchText(control)
{
    productService.setSearchText(control.value);
}

function setCategory(control)
{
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

function setPriceRange(control)
{
    // Option values look like "25-49.99". A missing side means no limit.
    const [minPrice, maxPrice = ''] = control.value.split('-');
    productService.addMinPriceFilter(minPrice);
    productService.addMaxPriceFilter(maxPrice);
    productService.search();
}

function closeError(control)
{
    setTimeout(() => {
        control.click();
    },3000);
}

document.addEventListener('DOMContentLoaded', () => {

    loadHome();
});
