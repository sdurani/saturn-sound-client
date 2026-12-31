let ordersService;

class OrdersService
{
    dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });

    async loadOrders()
    {
        const session = userService.getCurrentUser();
        const main = document.getElementById('main');
        const loading = showLoading(main, true, 'Finding your orders');
        const isCurrent = () => loading.isConnected && userService.getCurrentUser() === session;
        let rendered = false;

        try
        {
            const { data } = await axios.get(`${config.baseUrl}/orders`, { headers: userService.getHeader() });
            const orders = data.map(order => this.orderData(order));
            rendered = await templateBuilder.build('orders', { orders, noOrders: orders.length === 0 }, 'main', () => {
                for (const image of main.querySelectorAll('img[data-cover]')) productService.loadCover(image, image.dataset.cover);
            }, isCurrent);
        }
        catch (error)
        {
            console.log(error);
        }

        if (!rendered && isCurrent())
        {
            showCatalogStatus(main, 'Could not load your orders.', () => this.loadOrders());
        }
    }

    // The template only prints text, so dates and prices are formatted here.
    orderData(order)
    {
        const money = amount => cartService.currency.format(amount);
        const count = order.items.reduce((total, item) => total + item.quantity, 0);

        return {
            ...order,
            date: this.dateFormat.format(new Date(order.date)),
            cityLine: [order.city, `${order.state} ${order.zip}`.trim()].filter(Boolean).join(', '),
            itemCount: count === 1 ? '1 item' : `${count} items`,
            covers: order.items.slice(0, 4),
            items: order.items.map(item => ({
                ...item,
                ...productService.splitName(item.name),
                // Before the discount, like the bag, so the items add up to the subtotal.
                price: money(item.salesPrice * item.quantity)
            })),
            subtotal: money(order.subtotal),
            discount: order.discountAmount > 0 ? money(order.discountAmount) : '',
            shipping: money(order.shippingAmount),
            total: money(order.total)
        };
    }
}

document.addEventListener('DOMContentLoaded', () => {
    ordersService = new OrdersService();
});
