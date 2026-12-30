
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

    getHeaders()
    {
        const headers = {
            'Content-Type': 'application/json'
        }

        if(this.currentUser.token)
        {
            headers.Authorization = `Bearer ${this.currentUser.token}`;
        }

        return headers;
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
        localStorage.removeItem('user');
        this.currentUser = {};
        cartService.syncSession();
        cartService.updateCartDisplay();

        hideModalForm();
        templateBuilder.clear('main');
        this.setHeaderLogin();
        loadHome();
    }

}

document.addEventListener('DOMContentLoaded', () => {
    userService = new UserService();
    userService.setHeaderLogin();
});
