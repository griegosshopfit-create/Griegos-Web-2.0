
/* =========================================
   GRIEGOS ADMIN
   MÓDULO: PRODUCTOS
   VERSION: 0.2
========================================= */

(() => {
    "use strict";

    const categories = [
        "Suplementos",
        "Accesorios",
        "Ropa deportiva",
        "Otros"
    ];

    const statuses = {
        published: "Publicado",
        draft: "Borrador",
        archived: "Archivado"
    };

    // REGISTROS FICTICIOS PARA DEMOSTRACIÓN

    let products = [
        {
            id: 1,
            sku: "DEMO-001",
            name: "Creatina monohidratada",
            brand: "Marca de ejemplo",
            category: "Suplementos",
            price: 20,
            stock1: 10,
            stock2: 8,
            status: "published",
            image: "",
            description: "Producto ficticio de demostración."
        },
        {
            id: 2,
            sku: "DEMO-002",
            name: "Toalla deportiva",
            brand: "GRIEGOS",
            category: "Accesorios",
            price: 10,
            stock1: 7,
            stock2: 5,
            status: "published",
            image: "",
            description: ""
        },
        {
            id: 3,
            sku: "DEMO-003",
            name: "Shaker deportivo",
            brand: "Marca de ejemplo",
            category: "Accesorios",
            price: 8,
            stock1: 0,
            stock2: 0,
            status: "published",
            image: "",
            description: ""
        },
        {
            id: 4,
            sku: "DEMO-004",
            name: "Guantillas de entrenamiento",
            brand: "Marca de ejemplo",
            category: "Accesorios",
            price: 12,
            stock1: 4,
            stock2: 2,
            status: "published",
            image: "",
            description: ""
        },
        {
            id: 5,
            sku: "DEMO-005",
            name: "Termo deportivo",
            brand: "Marca de ejemplo",
            category: "Accesorios",
            price: 15,
            stock1: 5,
            stock2: 4,
            status: "draft",
            image: "",
            description: ""
        },
        {
            id: 6,
            sku: "DEMO-006",
            name: "Proteína de ejemplo",
            brand: "Marca de ejemplo",
            category: "Suplementos",
            price: 35,
            stock1: 2,
            stock2: 1,
            status: "draft",
            image: "",
            description: ""
        }
    ];

    let nextId = 7;

    /* =========================================
       UTILIDADES
    ========================================= */

    const escape = value => String(value ?? "").replace(
        /[&<>"']/g,
        char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]
    );

    const normalize = value => String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

    const stock = product => product.stock1 + product.stock2;

    const money = value => `$${Number(value).toFixed(2)}`;

    function validImage(path) {
        return path === "" ||
            /^(?:\/(?!\/)|(?:\.\.\/)*|\.\/)?[a-zA-Z0-9_][a-zA-Z0-9_./%-]*\.(png|jpe?g|webp|avif|gif)$/i.test(path);
    }

    function findProduct(id) {
        return products.find(product => product.id === Number(id));
    }

    function metric(label, value, note) {
        return `
            <article class="card">
                <div class="metric-label">${escape(label)}</div>
                <div class="metric-value">${escape(value)}</div>
                <div class="metric-note">${escape(note)}</div>
            </article>
        `;
    }

    function categoryOptions() {
        return categories.map(category => `
            <option value="${escape(category)}">
                ${escape(category)}
            </option>
        `).join("");
    }

    function statusOptions() {
        return Object.entries(statuses).map(([value, label]) => `
            <option value="${value}">${label}</option>
        `).join("");
    }

    /* =========================================
       INTERFAZ PRINCIPAL
    ========================================= */

    function template() {
        return `
            <section class="gp-module">

                <div class="page-header">
                    <div>
                        <div class="eyebrow">COMERCIO / STORE</div>
                        <h1>Productos</h1>
                        <p class="muted">
                            Gestiona el catálogo de GRIEGOS STORE.
                        </p>
                    </div>

                    <button class="btn btn-primary" data-gp="new">
                        + Nuevo producto
                    </button>
                </div>

                <div class="notice">
                    Modo demostración. Los cambios son temporales
                    y no modifican la tienda pública.
                </div>

                <section
                    class="grid grid-four gp-metrics"
                    id="gpMetrics">
                </section>

                <article class="card">

                    <div class="gp-toolbar">

                        <input
                            type="search"
                            class="gp-field gp-search"
                            id="gpSearch"
                            placeholder="Buscar nombre, SKU o marca..."
                            aria-label="Buscar productos">

                        <select
                            class="gp-field"
                            id="gpCategory"
                            aria-label="Filtrar categoría">
                            <option value="">Todas las categorías</option>
                            ${categoryOptions()}
                        </select>

                        <select
                            class="gp-field"
                            id="gpStatus"
                            aria-label="Filtrar estado">
                            <option value="">Todos los estados</option>
                            ${statusOptions()}
                        </select>

                        <select
                            class="gp-field"
                            id="gpStock"
                            aria-label="Filtrar existencias">
                            <option value="">Todo el stock</option>
                            <option value="available">Disponible</option>
                            <option value="low">Stock bajo</option>
                            <option value="empty">Agotado</option>
                        </select>

                        <button class="btn" data-gp="clear">
                            Limpiar
                        </button>

                    </div>

                    <div class="gp-bulk">

                        <span class="gp-bulk-count" id="gpSelected">
                            0 seleccionados
                        </span>

                        <button
                            class="btn"
                            data-gp="bulk-published"
                            disabled>
                            Publicar
                        </button>

                        <button
                            class="btn"
                            data-gp="bulk-draft"
                            disabled>
                            Ocultar
                        </button>

                        <button
                            class="btn"
                            data-gp="bulk-archived"
                            disabled>
                            Archivar
                        </button>

                    </div>

                    <div class="table-wrapper">

                        <table class="gp-table">

                            <thead>
                                <tr>
                                    <th scope="col">
                                        <input
                                            type="checkbox"
                                            class="gp-check"
                                            id="gpSelectAll"
                                            aria-label="Seleccionar todos los resultados">
                                    </th>
                                    <th scope="col">Producto</th>
                                    <th scope="col">Categoría</th>
                                    <th scope="col">Precio USD</th>
                                    <th scope="col">GSF1</th>
                                    <th scope="col">GSF2</th>
                                    <th scope="col">Total</th>
                                    <th scope="col">Estado</th>
                                    <th scope="col">Acciones</th>
                                </tr>
                            </thead>

                            <tbody id="gpRows"></tbody>

                        </table>

                    </div>

                    <div class="gp-footer">
                        <span id="gpResultCount"></span>

                        <button class="btn" data-gp="export">
                            Exportar resultados CSV
                        </button>
                    </div>

                    <div
                        class="gp-message"
                        id="gpMessage"
                        role="status"
                        aria-live="polite">
                    </div>

                </article>

                ${formTemplate()}

            </section>
        `;
    }

    /* =========================================
       FORMULARIO
    ========================================= */

    function formTemplate() {
        return `
            <dialog
                class="gp-dialog"
                id="gpDialog"
                aria-labelledby="gpDialogTitle">

                <div class="gp-dialog-header">

                    <div>
                        <div class="eyebrow">CATÁLOGO</div>
                        <h2 id="gpDialogTitle">Nuevo producto</h2>
                    </div>

                    <button
                        class="gp-close"
                        type="button"
                        data-gp="close"
                        aria-label="Cerrar formulario">
                        ×
                    </button>

                </div>

                <form id="gpForm">

                    <div class="gp-form-body">

                        <div class="gp-form-grid">

                            <div class="gp-form-group gp-full">
                                <label for="gpName">Nombre del producto *</label>
                                <input
                                    class="gp-field"
                                    id="gpName"
                                    name="name"
                                    maxlength="150"
                                    required>
                            </div>

                            <div class="gp-form-group">
                                <label for="gpSku">SKU *</label>
                                <input
                                    class="gp-field"
                                    id="gpSku"
                                    name="sku"
                                    maxlength="60"
                                    required>
                                <p class="gp-form-hint">
                                    Identificador comercial único.
                                </p>
                            </div>

                            <div class="gp-form-group">
                                <label for="gpBrand">Marca</label>
                                <input
                                    class="gp-field"
                                    id="gpBrand"
                                    name="brand"
                                    maxlength="100">
                            </div>

                            <div class="gp-form-group">
                                <label for="gpFormCategory">Categoría *</label>
                                <select
                                    class="gp-field"
                                    id="gpFormCategory"
                                    name="category"
                                    required>
                                    ${categoryOptions()}
                                </select>
                            </div>

                            <div class="gp-form-group">
                                <label for="gpPrice">Precio USD *</label>
                                <input
                                    class="gp-field"
                                    id="gpPrice"
                                    name="price"
                                    type="number"
                                    min="0"
                                    max="100000"
                                    step="0.01"
                                    required>
                            </div>

                            <div class="gp-form-group">
                                <label for="gpFormStatus">Visibilidad</label>
                                <select
                                    class="gp-field"
                                    id="gpFormStatus"
                                    name="status">
                                    ${statusOptions()}
                                </select>
                            </div>

                            <div class="gp-form-group">
                                <label for="gpImage">Ruta local de imagen</label>
                                <input
                                    class="gp-field"
                                    id="gpImage"
                                    name="image"
                                    placeholder="../assets/products/example.webp"
                                    maxlength="300">
                                <p class="gp-form-hint">
                                    Opcional. No sube archivos al servidor.
                                </p>
                            </div>

                            <div class="gp-form-group gp-full">
                                <label for="gpDescription">Descripción</label>
                                <textarea
                                    class="gp-field"
                                    id="gpDescription"
                                    name="description"
                                    maxlength="3000"
                                    rows="5"></textarea>
                            </div>

                        </div>

                        <div class="gp-form-inventory">

                            <h2>Inventario por almacén</h2>

                            <div class="gp-inventory-values">
                                <div>
                                    <span class="small muted">GSF1</span>
                                    <strong id="gpFormStock1">0</strong>
                                </div>

                                <div>
                                    <span class="small muted">GSF2</span>
                                    <strong id="gpFormStock2">0</strong>
                                </div>

                                <div>
                                    <span class="small muted">Total</span>
                                    <strong id="gpFormStockTotal">0</strong>
                                </div>
                            </div>

                            <p class="gp-form-hint">
                                Las existencias se administrarán
                                desde el módulo de inventario.
                            </p>

                        </div>

                        <p
                            class="gp-message gp-error"
                            id="gpFormError"
                            role="alert">
                        </p>

                    </div>

                    <div class="gp-form-footer">

                        <button
                            class="btn"
                            type="button"
                            data-gp="close">
                            Cancelar
                        </button>

                        <button class="btn btn-primary" type="submit">
                            Guardar producto
                        </button>

                    </div>

                </form>

            </dialog>
        `;
    }

    /* =========================================
       INICIALIZACIÓN DEL MÓDULO
    ========================================= */

    function mount(root) {

        root.innerHTML = template();

        const module = root.querySelector(".gp-module");
        const $ = selector => module.querySelector(selector);

        const form = $("#gpForm");
        const dialog = $("#gpDialog");

        const selected = new Set();

        let editingId = null;

        function announce(message) {
            $("#gpMessage").textContent = message;
        }

        /* MÉTRICAS */

        function renderMetrics() {

            const active = products.filter(
                product => product.status !== "archived"
            );

            $("#gpMetrics").innerHTML = [
                metric(
                    "Productos",
                    active.length,
                    "Excluye archivados"
                ),
                metric(
                    "Publicados",
                    active.filter(
                        product => product.status === "published"
                    ).length,
                    "Visibilidad comercial"
                ),
                metric(
                    "Agotados",
                    active.filter(
                        product => stock(product) === 0
                    ).length,
                    "Sin existencias"
                ),
                metric(
                    "Borradores",
                    active.filter(
                        product => product.status === "draft"
                    ).length,
                    "Sin publicar"
                )
            ].join("");
        }

        /* BÚSQUEDA Y FILTROS */

        function filteredProducts() {

            const query = normalize($("#gpSearch").value);
            const category = $("#gpCategory").value;
            const status = $("#gpStatus").value;
            const availability = $("#gpStock").value;

            return products.filter(product => {

                const searchable = normalize([
                    product.name,
                    product.sku,
                    product.brand,
                    product.category
                ].join(" "));

                const total = stock(product);

                if (query && !searchable.includes(query)) {
                    return false;
                }

                if (category && product.category !== category) {
                    return false;
                }

                if (status && product.status !== status) {
                    return false;
                }

                if (availability === "available" && total === 0) {
                    return false;
                }

                if (availability === "low" &&
                    (total === 0 || total > 5)) {
                    return false;
                }

                if (availability === "empty" && total !== 0) {
                    return false;
                }

                return true;
            });
        }

        /* FILAS DEL CATÁLOGO */

        function renderRows() {

            const visible = filteredProducts();

            $("#gpRows").innerHTML = visible.length
                ? visible.map(product => {

                    const total = stock(product);

                    const stockClass = total === 0
                        ? "gp-stock-empty"
                        : total <= 5
                            ? "gp-stock-low"
                            : "";

                    const statusClass = product.status === "published"
                        ? "status-success"
                        : product.status === "draft"
                            ? "status-warning"
                            : "";

                    const image = product.image &&
                        validImage(product.image)
                            ? `<img
                                src="${escape(product.image)}"
                                alt="${escape(product.name)}"
                                loading="lazy">`
                            : `<span aria-hidden="true">▣</span>`;

                    return `
                        <tr>

                            <td>
                                <input
                                    type="checkbox"
                                    class="gp-check"
                                    data-select="${product.id}"
                                    aria-label="Seleccionar ${escape(product.name)}"
                                    ${selected.has(product.id) ? "checked" : ""}>
                            </td>

                            <td>
                                <div class="gp-product">
                                    <div class="gp-thumbnail">
                                        ${image}
                                    </div>

                                    <div>
                                        <div class="gp-product-name">
                                            ${escape(product.name)}
                                        </div>
                                        <div class="gp-product-detail">
                                            ${escape(product.sku)}
                                            · ${escape(product.brand || "Sin marca")}
                                        </div>
                                    </div>
                                </div>
                            </td>

                            <td>${escape(product.category)}</td>

                            <td class="gp-price">
                                ${money(product.price)}
                            </td>

                            <td>${product.stock1}</td>
                            <td>${product.stock2}</td>

                            <td class="gp-stock ${stockClass}">
                                ${total}
                                ${total === 0 ? " · Agotado" : ""}
                            </td>

                            <td>
                                <span class="status ${statusClass}">
                                    ${statuses[product.status]}
                                </span>
                            </td>

                            <td>
                                <div class="gp-actions">
                                    <button
                                        class="gp-action"
                                        data-gp="edit"
                                        data-id="${product.id}">
                                        Editar
                                    </button>

                                    <button
                                        class="gp-action"
                                        data-gp="duplicate"
                                        data-id="${product.id}">
                                        Duplicar
                                    </button>

                                    <button
                                        class="gp-action"
                                        data-gp="toggle"
                                        data-id="${product.id}">
                                        ${product.status === "published"
                                            ? "Ocultar"
                                            : "Publicar"}
                                    </button>
                                </div>
                            </td>

                        </tr>
                    `;
                }).join("")
                : `
                    <tr>
                        <td colspan="9" class="gp-empty">
                            No se encontraron productos.
                        </td>
                    </tr>
                `;

            $("#gpResultCount").textContent =
                `${visible.length} de ${products.length} productos`;

            syncSelection();

            $('[data-gp="export"]').disabled =
                visible.length === 0;
        }

        /* SELECCIÓN MÚLTIPLE */

        function syncSelection() {

            const visible = filteredProducts();

            const selectedVisible = visible.filter(
                product => selected.has(product.id)
            ).length;

            $("#gpSelectAll").checked =
                visible.length > 0 &&
                selectedVisible === visible.length;

            $("#gpSelectAll").indeterminate =
                selectedVisible > 0 &&
                selectedVisible < visible.length;

            $("#gpSelectAll").disabled = visible.length === 0;

            $("#gpSelected").textContent =
                `${selected.size} seleccionados`;

            module.querySelectorAll('[data-gp^="bulk-"]')
                .forEach(button => {
                    button.disabled = selected.size === 0;
                });
        }

        function refresh() {
            renderMetrics();
            renderRows();
        }

        function clearFilters() {
            $("#gpSearch").value = "";
            $("#gpCategory").value = "";
            $("#gpStatus").value = "";
            $("#gpStock").value = "";

            selected.clear();
            renderRows();
        }

        /* EDICIÓN Y DUPLICACIÓN */

        function openForm(product = null, duplicate = false) {

            editingId = product && !duplicate
                ? product.id
                : null;

            form.reset();
            $("#gpFormError").textContent = "";

            $("#gpDialogTitle").textContent = duplicate
                ? "Duplicar producto"
                : product
                    ? "Editar producto"
                    : "Nuevo producto";

            form.elements.namedItem("name").value = duplicate
                ? `${product.name} (copia)`
                : product?.name ?? "";

            form.elements.namedItem("sku").value = duplicate
                ? ""
                : product?.sku ?? "";

            form.elements.namedItem("brand").value =
                product?.brand ?? "";

            form.elements.namedItem("category").value =
                product?.category ?? categories[0];

            form.elements.namedItem("price").value =
                product?.price ?? "";

            form.elements.namedItem("status").value = duplicate
                ? "draft"
                : product?.status ?? "draft";

            form.elements.namedItem("image").value =
                product?.image ?? "";

            form.elements.namedItem("description").value =
                product?.description ?? "";

            const stock1 = editingId !== null
                ? product.stock1
                : 0;

            const stock2 = editingId !== null
                ? product.stock2
                : 0;

            $("#gpFormStock1").textContent = stock1;
            $("#gpFormStock2").textContent = stock2;
            $("#gpFormStockTotal").textContent = stock1 + stock2;

            dialog.showModal();
            $("#gpName").focus();
        }

        /* GUARDAR PRODUCTO */

        form.addEventListener("submit", event => {

            event.preventDefault();

            const data = new FormData(form);

            const name = String(data.get("name")).trim();
            const sku = String(data.get("sku")).trim().toUpperCase();
            const brand = String(data.get("brand")).trim();
            const priceText = String(data.get("price")).trim();
            const price = Number(priceText);
            const category = String(data.get("category"));
            const status = String(data.get("status"));
            const image = String(data.get("image")).trim();

            const error = message => {
                $("#gpFormError").textContent = message;
            };

            if (!name || !sku || !priceText) {
                error("Completa los campos obligatorios.");
                return;
            }

            if (!Number.isFinite(price) ||
                price < 0 ||
                price > 100000) {
                error("Introduce un precio válido.");
                return;
            }

            if (products.some(product =>
                normalize(product.sku) === normalize(sku) &&
                product.id !== editingId
            )) {
                error("Este SKU ya pertenece a otro producto.");
                return;
            }

            if (!categories.includes(category) ||
                !Object.hasOwn(statuses, status)) {
                error("La categoría o el estado no son válidos.");
                return;
            }

            if (!validImage(image)) {
                error("Utiliza una ruta local de imagen válida.");
                return;
            }

            const existing = findProduct(editingId);

            const product = {
                id: existing?.id ?? nextId++,
                sku,
                name,
                brand,
                category,
                price: Math.round(price * 100) / 100,
                status,
                image,
                description: String(
                    data.get("description")
                ).trim(),
                stock1: existing?.stock1 ?? 0,
                stock2: existing?.stock2 ?? 0
            };

            if (existing) {
                products = products.map(item =>
                    item.id === existing.id ? product : item
                );
            } else {
                products.unshift(product);
            }

            dialog.close();

            selected.clear();
            refresh();

            announce(
                "Producto guardado temporalmente en la demostración."
            );
        });

        /* ESTADOS Y ACCIONES MASIVAS */

        function setBulkStatus(status) {

            if (!selected.size ||
                !Object.hasOwn(statuses, status)) {
                return;
            }

            const quantity = selected.size;

            if (status === "archived" &&
                !window.confirm(
                    `¿Archivar ${quantity} producto(s) de demostración?`
                )) {
                return;
            }

            products = products.map(product =>
                selected.has(product.id)
                    ? { ...product, status }
                    : product
            );

            selected.clear();
            refresh();

            announce(
                `${quantity} producto(s) actualizados en la demostración.`
            );
        }

        /* EXPORTACIÓN CSV */

        function csvCell(value) {

            let text = String(value ?? "");

            // Previene fórmulas al abrir en una hoja de cálculo.
            if (/^\s*[=+\-@]/.test(text) ||
                /^[\t\r\n]/.test(text)) {
                text = "'" + text;
            }

            return `"${text.replace(/"/g, '""')}"`;
        }

        function exportCSV() {

            const rows = [
                [
                    "SKU",
                    "Producto",
                    "Marca",
                    "Categoría",
                    "Precio USD",
                    "GSF1",
                    "GSF2",
                    "Stock total",
                    "Estado"
                ],
                ...filteredProducts().map(product => [
                    product.sku,
                    product.name,
                    product.brand,
                    product.category,
                    product.price.toFixed(2),
                    product.stock1,
                    product.stock2,
                    stock(product),
                    statuses[product.status]
                ])
            ];

            const csv = rows.map(row =>
                row.map(csvCell).join(";")
            ).join("\r\n");

            const blob = new Blob(
                ["\uFEFF", csv],
                { type: "text/csv;charset=utf-8;" }
            );

            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");

            link.href = url;
            link.download = "griegos-productos-DEMO.csv";

            document.body.appendChild(link);
            link.click();
            link.remove();

            setTimeout(() => URL.revokeObjectURL(url), 1000);

            announce("Archivo CSV de demostración generado.");
        }

        /* EVENTOS DE LA INTERFAZ */

        $("#gpSearch").addEventListener("input", () => {
            selected.clear();
            renderRows();
        });

        ["#gpCategory", "#gpStatus", "#gpStock"].forEach(selector => {

            $(selector).addEventListener("change", () => {
                selected.clear();
                renderRows();
            });

        });

        module.addEventListener("change", event => {

            const target = event.target;

            if (target.id === "gpSelectAll") {

                filteredProducts().forEach(product => {

                    if (target.checked) {
                        selected.add(product.id);
                    } else {
                        selected.delete(product.id);
                    }

                });

                renderRows();
                return;
            }

            if (target.matches("[data-select]")) {

                const id = Number(target.dataset.select);

                if (target.checked) {
                    selected.add(id);
                } else {
                    selected.delete(id);
                }

                syncSelection();
            }

        });

        module.addEventListener("click", event => {

            const button = event.target.closest("[data-gp]");

            if (!button || button.disabled) return;

            const action = button.dataset.gp;
            const product = findProduct(button.dataset.id);

            switch (action) {

                case "new":
                    openForm();
                    break;

                case "edit":
                    if (product) openForm(product);
                    break;

                case "duplicate":
                    if (product) openForm(product, true);
                    break;

                case "close":
                    dialog.close();
                    break;

                case "clear":
                    clearFilters();
                    announce("");
                    break;

                case "toggle":
                    if (!product) break;

                    product.status =
                        product.status === "published"
                            ? "draft"
                            : "published";

                    selected.clear();
                    refresh();
                    announce("Estado actualizado en la demostración.");
                    break;

                case "export":
                    exportCSV();
                    break;

                default:
                    if (action.startsWith("bulk-")) {
                        setBulkStatus(action.slice(5));
                    }
            }
        });

        // Sustituye imágenes locales que no se encuentran.

        module.addEventListener("error", event => {
            if (event.target.matches(".gp-thumbnail img")) {
                event.target.parentElement.textContent = "▣";
            }
        }, true);

        refresh();
    }

    window.GriegosProducts = Object.freeze({ mount });

})();
