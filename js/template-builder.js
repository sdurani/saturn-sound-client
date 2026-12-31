let templateBuilder = {};

// Templates end in .mustache because Live Server adds its own code to .html files, which breaks them.
class TemplateBuilder
{
    async build(templateName, value, target, callback, shouldRender)
    {
        try
        {
            const response = await axios.get(`templates/${templateName}.mustache`);
            if (shouldRender && !shouldRender()) return false;

            document.getElementById(target).innerHTML = Mustache.render(response.data, value);
            if (callback) callback();
            return true;
        }
        catch (error)
        {
            console.log(error);
            return false;
        }
    }

    clear(target)
    {
        document.getElementById(target).innerHTML = "";
    }

    append(templateName, value, target)
    {
        axios.get(`templates/${templateName}.mustache`)
             .then(response => {
                 try
                 {
                     const template = response.data;
                     const html = Mustache.render(template, value);

                     const element = this.createElementFromHTML(html);
                     const parent = document.getElementById(target);
                     parent.appendChild(element);

                     if(target == "errors")
                     {
                         setTimeout(() => element.remove(), 5000);
                     }
                 }
                 catch(e)
                 {
                     console.log(e);
                 }
             })
    }

    createElementFromHTML(htmlString)
    {
        const div = document.createElement('div');
        div.innerHTML = htmlString.trim();

        // Change this to div.childNodes to support multiple top-level nodes.
        return div.firstChild;
    }

}

document.addEventListener('DOMContentLoaded', () => {
    templateBuilder = new TemplateBuilder();
});
