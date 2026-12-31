# 🪐 Saturn Sound

An online record store for late nights. Browse vinyl, CDs and accessories, listen to song previews, and check out.

I built this for my Year Up United capstone. It runs on a Spring Boot API in its own repo: **[saturn-sound-api](https://github.com/sdurani/saturn-sound-api)**

![The Saturn Sound home page](docs/screenshots/home.jpg)

## Features

- Home page with the newest records and staff picks
- Search, sort, and filter by category, price, genre or color
- Tracklists with 30-second previews, and a record that spins while a song plays
- A bag with quantities, a student discount and shipping by state
- Accounts with a saved address and order history
- Works on phones, and calms the animations for people who turn motion off

## Tech stack

- HTML, CSS and JavaScript
- Mustache for the page templates
- Axios for calls to the API
- Bootstrap for the base styles

## Quick start

**1. Start the API**

The site needs it for everything, so follow the steps in [saturn-sound-api](https://github.com/sdurani/saturn-sound-api#quick-start) first.

**2. Clone this repo**

```bash
git clone https://github.com/sdurani/saturn-sound-client.git
```

**3. Open the site**

Open the folder in VS Code, right-click `index.html` and choose **Open with Live Server**. You need the Live Server extension for this.

**4. Sign in**

Create an account, or use the demo one: username `user`, password `password`.

If your API isn't at `http://localhost:8080`, change the address in `js/config.js`.

## Screenshots

**Shop**

![Vinyl page with filters and sorting](docs/screenshots/shop.jpg)

**Product page, with a preview playing**

![SOS by SZA with its tracklist and a spinning record](docs/screenshots/product.jpg)

| Bag | Order placed |
| --- | --- |
| ![Bag with the student discount and shipping](docs/screenshots/bag.jpg) | ![Thank you page with a puppy on a swing](docs/screenshots/thank-you.jpg) |

| My orders | Profile |
| --- | --- |
| ![An order with its items, total and address](docs/screenshots/orders.jpg) | ![Profile form](docs/screenshots/profile.jpg) |

**On a phone**

<p>
  <img src="docs/screenshots/home-phone.jpg" alt="Home page on a phone" width="260">
  <img src="docs/screenshots/product-phone.jpg" alt="Product page on a phone" width="260">
</p>

## File structure

```text
saturn-sound-client/
├── .idea/                           # IntelliJ settings
│   ├── .gitignore
│   ├── misc.xml
│   ├── modules.xml
│   └── vcs.xml
├── css/                             # styles
│   ├── lib/                         # Bootstrap
│   │   └── bootstrap.css
│   └── main.css
├── docs/screenshots/                # README pictures
│   ├── bag.jpg
│   ├── home-phone.jpg
│   ├── home.jpg
│   ├── orders.jpg
│   ├── product-phone.jpg
│   ├── product.jpg
│   ├── profile.jpg
│   ├── shop.jpg
│   └── thank-you.jpg
├── images/                          # logo and pictures
│   ├── products/                    # 146 product photos
│   ├── loading-saturn.svg
│   ├── logo.svg
│   ├── saturn-cover.png
│   ├── thank-you-puppy-still.png
│   └── thank-you-puppy.gif
├── js/                              # site code
│   ├── lib/                         # Axios and Mustache
│   │   ├── axios.min.js
│   │   └── mustache.js
│   ├── services/                    # calls to the API
│   │   ├── categories-service.js
│   │   ├── orders-service.js
│   │   ├── products-service.js
│   │   ├── profile-service.js
│   │   ├── shoppingcart-service.js
│   │   └── user-service.js
│   ├── application.js               # page navigation and forms
│   ├── config.js                    # API address
│   ├── filter.js                    # shop filters and sorting
│   ├── preview-player.js            # song previews
│   ├── sparkles.js                  # mouse sparkles
│   ├── staff-picks.js               # home page picks
│   └── template-builder.js          # loads the templates
├── templates/                       # page templates
│   ├── error.mustache
│   ├── header.mustache
│   ├── home.mustache
│   ├── image-detail.mustache
│   ├── login-form.mustache
│   ├── orders.mustache
│   ├── product-detail.mustache
│   ├── product.mustache
│   ├── profile.mustache
│   ├── register-form.mustache
│   ├── shop.mustache
│   └── tracklist.mustache
├── .gitignore
├── index.html                       # start here
├── README.md
└── saturn-sound-client.iml
```

## Acknowledgements

This started from the capstone starter code from Year Up United. Song previews come from iTunes, and the album covers and music belong to the artists and their labels.
