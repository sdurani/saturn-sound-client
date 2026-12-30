let profileService;

class ProfileService
{
    async loadProfile()
    {
        const session = userService.getCurrentUser();
        const main = document.getElementById('main');
        const loading = showLoading(main, true, 'Finding your profile');
        const isCurrent = () => loading.isConnected && userService.getCurrentUser() === session;
        let rendered = false;

        try
        {
            const { data: profile } = await axios.get(`${config.baseUrl}/profile`, { headers: userService.getHeader() });
            rendered = await templateBuilder.build('profile', {}, 'main', () => {
                // Set values here, because the template would cut off text at a quote mark.
                for (const input of main.querySelectorAll('.field input')) input.value = profile[input.name];
            }, isCurrent);
        }
        catch (error)
        {
            console.log(error);
        }

        if (!rendered && isCurrent())
        {
            showCatalogStatus(main, 'Could not load your profile.', () => this.loadProfile());
        }
    }

    updateProfile(profile)
    {
        return axios.put(`${config.baseUrl}/profile`, profile, { headers: userService.getHeader() });
    }
}

document.addEventListener("DOMContentLoaded", () => {
   profileService = new ProfileService();
});
