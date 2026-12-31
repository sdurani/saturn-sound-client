
let userService;

class UserService {
    currentUser = {};

    constructor()
    {
        this.loadUser();
    }

    getHeader()
    {
        if(this.currentUser.token) {
            return {
                    'Authorization': `Bearer ${this.currentUser.token}`
            };
        }

        return {};
    }

    saveUser(user)
    {
        this.currentUser = {
            token: user.token,
            userId: user.user.id,
            username: user.user.username,
            role: user.user.authorities[0].name
        }
        localStorage.setItem('user', JSON.stringify(this.currentUser));
    }

    loadUser()
    {
        const user = localStorage.getItem('user');
        if(user)
        {
            this.currentUser = JSON.parse(user);
        }
    }

    getUserName()
    {
        return this.isLoggedIn() ? this.currentUser.username : '';
    }

    isLoggedIn()
    {
        return Boolean(this.currentUser.token);
    }

    getCurrentUser()
    {
        return this.currentUser;
    }

    setHeaderLogin()
    {
        const user = {
                username: this.getUserName(),
                loggedin: this.isLoggedIn(),
                loggedout: !this.isLoggedIn()
            };

        const session = this.currentUser;
        templateBuilder.build('header', user, 'header-user',
            () => {
                // The header holds the search box, so keep what was typed in it.
                document.getElementById('search-text').value = productService?.searchText ?? '';
                highlightCurrentPage();
                cartService?.updateCartDisplay();
            },
            () => this.currentUser === session);
    }

    register(username, password, confirmPassword)
    {
        return axios.post(`${config.baseUrl}/register`, { username, password, confirmPassword, role: 'USER' });
    }

    async authenticate(username, password)
    {
        const response = await axios.post(`${config.baseUrl}/login`, { username, password });
        return response.data;
    }

    startSession(user)
    {
        this.saveUser(user);
        this.setHeaderLogin();
        productService.enableButtons();
        cartService.loadCart();
    }

    logout()
    {
        this.endSession();
        loadHome();
    }

    // The API stopped accepting this sign-in, so sign out instead of showing errors.
    expireSession()
    {
        const accountPages = { cart: showCart, profile: editProfile, orders: showOrders };
        const reopen = accountPages[currentPage];

        this.endSession();
        templateBuilder.append('error', { error: 'Your sign-in expired. Please sign in again.' }, 'errors');

        // Only these pages need an account. Anywhere else, the shopper can keep browsing.
        if (reopen) showLoginForm(reopen);
        else reopenLastPage();
    }

    endSession()
    {
        localStorage.removeItem('user');
        this.currentUser = {};
        cartService.syncSession();
        cartService.updateCartDisplay();

        hideModalForm();
        templateBuilder.clear('main');
        this.setHeaderLogin();
    }

}

// Sign-ins last 30 hours. A late answer to an earlier sign-in is ignored.
axios.interceptors.response.use(undefined, error => {
    const sentToken = error.config?.headers?.Authorization;
    if (error.response?.status === 401 && sentToken && sentToken === userService.getHeader().Authorization)
    {
        userService.expireSession();
    }
    return Promise.reject(error);
});

document.addEventListener('DOMContentLoaded', () => {
    userService = new UserService();
    userService.setHeaderLogin();
});
