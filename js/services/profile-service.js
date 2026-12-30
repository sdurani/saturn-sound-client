let profileService;

class ProfileService
{
    loadProfile()
    {
        if (!userService.isLoggedIn()) return;

        const session = userService.getCurrentUser();
        const isCurrentSession = () => userService.getCurrentUser() === session;
        const url = `${config.baseUrl}/profile`;
        return axios.get(url, { headers: userService.getHeader() })
            .then(response => {
                if (isCurrentSession())
                {
                    templateBuilder.build('profile', response.data, 'main', () => setCurrentPage('profile'), isCurrentSession);
                }
            })
            .catch(() => {
                if (isCurrentSession())
                {
                    templateBuilder.append('error', { error: 'Load profile failed.' }, 'errors');
                }
            });
    }

    updateProfile(profile)
    {
        if (!userService.isLoggedIn()) return;

        const session = userService.getCurrentUser();
        const url = `${config.baseUrl}/profile`;
        return axios.put(url, profile, { headers: userService.getHeader() })
            .then(() => {
                if (userService.getCurrentUser() === session)
                {
                    templateBuilder.append('message', { message: 'The profile has been updated.' }, 'errors');
                }
            })
            .catch(() => {
                if (userService.getCurrentUser() === session)
                {
                    templateBuilder.append('error', { error: 'Save profile failed.' }, 'errors');
                }
            });
    }

}

document.addEventListener("DOMContentLoaded", () => {
   profileService = new ProfileService();
});
