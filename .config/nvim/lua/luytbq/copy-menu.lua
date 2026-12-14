local copy_as = require("luytbq.copy-as")

local M = {}

-- Key of the last copied entry, replayed by '.'. Values are recomputed on every
-- open, so a repeat copies the current file's path, not the previous one.
local last_key

local VISUAL_REGTYPE = { v = "c", V = "l", ["\22"] = "b" }

local CONTENT_KEYS = { opdtk = "o", html = "t", markdown_html = "m", plain = "s" }

-- Called from a <Cmd> mapping the editor is still in visual mode, so the selection
-- is read from 'v' and '.' rather than the '< '> marks of the previous one.
---@param cmd_args? table
---@return CopyAsContent content
---@return integer l1
---@return integer l2
---@return string scope
local function read_scope(cmd_args)
    local mode = vim.fn.mode()
    if VISUAL_REGTYPE[mode] then
        local vpos, cpos = vim.fn.getpos("v"), vim.fn.getpos(".")
        local lines = vim.fn.getregion(vpos, cpos, { type = mode })
        local l1, l2 = math.min(vpos[2], cpos[2]), math.max(vpos[2], cpos[2])
        vim.cmd("normal! \27")
        return copy_as.content(lines, VISUAL_REGTYPE[mode]), l1, l2, ("selection L%d-%d"):format(l1, l2)
    end
    if cmd_args and cmd_args.range > 0 then
        local l1, l2 = cmd_args.line1, cmd_args.line2
        local lines = vim.api.nvim_buf_get_lines(0, l1 - 1, l2, false)
        return copy_as.content(lines), l1, l2, ("lines L%d-%d"):format(l1, l2)
    end
    local l = vim.fn.line(".")
    return copy_as.content(vim.api.nvim_buf_get_lines(0, 0, -1, false)), l, l, "buffer"
end

local JAVA_TYPE_DECLS = {
    class_declaration = true,
    interface_declaration = true,
    enum_declaration = true,
    record_declaration = true,
    annotation_type_declaration = true,
}

-- Method whose declaration header (annotations through the line holding '{')
-- contains the cursor line; nil when the cursor is in a body or outside any method.
---@return string? method
---@return string[]? types enclosing type names, outermost first
local function java_method_at_cursor()
    local ok, parser = pcall(vim.treesitter.get_parser, 0, "java")
    if not ok or not parser then return nil end
    local tree = parser:parse()[1]
    local row = vim.fn.line(".") - 1
    local col = #vim.fn.getline("."):match("^%s*")
    local node = tree:root():named_descendant_for_range(row, col, row, col)
    while node and node:type() ~= "method_declaration" and node:type() ~= "constructor_declaration" do
        node = node:parent()
    end
    if not node then return nil end

    local body = node:field("body")[1]
    local header_end = body and body:start() or node:end_()
    if row < node:start() or row > header_end then return nil end

    local types = {}
    local parent = node:parent()
    while parent do
        -- A method of an anonymous class has no name to reference from outside.
        if parent:type() == "object_creation_expression" and #types == 0 then return nil end
        if JAVA_TYPE_DECLS[parent:type()] then
            local name = parent:field("name")[1]
            if name then table.insert(types, 1, vim.treesitter.get_node_text(name, 0)) end
        end
        parent = parent:parent()
    end
    local name = node:field("name")[1]
    if not name or #types == 0 then return nil end
    return vim.treesitter.get_node_text(name, 0), types
end

local function path_items(l1, l2)
    local line_suffix = (l1 == l2) and (":" .. l1) or (":" .. l1 .. "-" .. l2)
    local name, rel, abs = vim.fn.expand("%:t"), vim.fn.expand("%:."), vim.fn.expand("%:p")

    -- Lowercase key copies the bare path, uppercase appends the line number.
    -- Dir entries have no line-number variant; 'h' mirrors the :h modifier of %:p:h.
    -- Keys must stay single-char: a 'd' prefix gets taken by the delete operator and which-key.
    local items = {
        { key = "f", label = "File name", value = name },
        { key = "F", label = "File name with line number", value = name .. line_suffix },
        { key = "r", label = "Related file path", value = rel },
        { key = "R", label = "Related file path with line number", value = rel .. line_suffix },
        { key = "a", label = "Absolute file path", value = abs },
        { key = "A", label = "Absolute file path with line number", value = abs .. line_suffix },
        { key = "d", label = "Related dir path", value = vim.fn.expand("%:.:h") },
        { key = "h", label = "Absolute dir path", value = vim.fn.expand("%:p:h") },
    }

    if vim.bo.filetype == "java" then
        local package
        for _, line in ipairs(vim.api.nvim_buf_get_lines(0, 0, -1, false)) do
            package = line:match("^%s*package%s+([%w_.]+)%s*;")
            if package then break end
        end
        local class = vim.fn.expand("%:t:r")
        -- Default package: there is nothing to copy for 'p', and the class name is already fully qualified.
        if package then
            table.insert(items, { key = "p", label = "Package name", value = package })
        end
        table.insert(items, {
            key = "c",
            label = "Full class name",
            value = package and (package .. "." .. class) or class,
        })

        -- pkg.Outer.Inner#method: IntelliJ "Copy Reference" format, also accepted
        -- by Surefire -Dtest and Javadoc {@link}. Overloads are not disambiguated.
        local method, types = java_method_at_cursor()
        if method then
            local type_name = table.concat(types, ".")
            table.insert(items, {
                key = "M",
                label = "Full class name + method",
                value = (package and (package .. ".") or "") .. type_name .. "#" .. method,
            })
        end
    end

    for _, item in ipairs(items) do
        item.group = "path"
    end
    return items
end

local function content_items(content)
    local recommended, others = copy_as.choices(content, vim.bo.filetype)
    local items = {
        { key = "y", format = recommended, label = copy_as.formats[recommended].label .. " (detected)" },
    }
    for _, id in ipairs(others) do
        table.insert(items, { key = CONTENT_KEYS[id], format = id, label = copy_as.formats[id].label })
    end
    for _, item in ipairs(items) do
        item.group = "content"
    end
    return items
end

---@param cmd_args? table args of the user command, nil when called from a mapping
function M.open(cmd_args)
    local content, l1, l2, scope = read_scope(cmd_args)
    local unnamed = vim.fn.expand("%:t") == ""

    local items = path_items(l1, l2)
    vim.list_extend(items, content_items(content))

    local by_key = {}
    for _, item in ipairs(items) do
        by_key[item.key] = item
    end
    local repeat_item = last_key and by_key[last_key]
    if repeat_item then
        table.insert(items, {
            key = ".",
            group = repeat_item.group,
            label = "Repeat: " .. repeat_item.label,
            target = repeat_item,
        })
    end

    local function copy(picker, item)
        picker:close()
        if not item then return end
        item = item.target or item
        last_key = item.key
        if item.group == "content" then
            copy_as.copy(content, item.format)
            return
        end
        -- An unnamed buffer still yields ':12' or '.' for some entries.
        if unnamed then
            vim.notify("Buffer has no file name", vim.log.levels.WARN)
            return
        end
        vim.fn.setreg("+", item.value)
        vim.notify("Copied: " .. item.value, vim.log.levels.INFO)
    end

    local actions, list_keys = {}, {}
    for i, item in ipairs(items) do
        item.idx = i
        item.text = item.label
        actions["copy_" .. item.key] = function(picker) copy(picker, item) end
        list_keys[item.key] = "copy_" .. item.key
    end

    local detected = copy_as.detect(content.lines, vim.bo.filetype)

    Snacks.picker.pick({
        title = ("Copy · %s · %s"):format(scope, detected),
        items = items,
        -- Start in the list so a single key copies; '/' or 'i' switches to fuzzy filtering.
        focus = "list",
        format = function(item)
            return {
                { "[" .. item.key .. "] ", "Special" },
                { ("%-8s"):format(item.group), "Comment" },
                { item.label },
            }
        end,
        preview = function(ctx)
            ctx.preview:reset()
            ctx.preview:minimal()
            ctx.preview:wo({ wrap = true })
            local item = ctx.item.target or ctx.item
            local text
            if item.group == "content" then
                text = "no preview available"
            else
                text = unnamed and "(empty)" or item.value
            end
            ctx.preview:set_lines({ text })
        end,
        layout = {
            preview = true,
            layout = {
                backdrop = false,
                width = 0.5,
                min_width = 80,
                max_width = 100,
                height = #items + 6,
                box = "vertical",
                border = true,
                title = "{title}",
                title_pos = "center",
                { win = "input", height = 1, border = "bottom" },
                { win = "list", border = "none" },
                { win = "preview", title = "Will copy", height = 2, border = "top" },
            },
        },
        actions = actions,
        win = { list = { keys = list_keys } },
        confirm = copy,
    })
end

vim.api.nvim_create_user_command("CopyMenu", M.open, { range = true, desc = "Copy path or content of buffer/selection" })

return M
