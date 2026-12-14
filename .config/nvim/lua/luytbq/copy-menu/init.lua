local copy_as = require("luytbq.copy-as")
local context = require("luytbq.copy-menu.context")
local catalog = require("luytbq.copy-menu.items")

local M = {}

-- Key of the last copied entry, replayed by '.'. Values are recomputed on every
-- open, so a repeat copies the current file's path, not the previous one.
local last_key

local function add_repeat_item(items)
    if not last_key then return end
    for _, item in ipairs(items) do
        if item.key == last_key then
            table.insert(items, { key = ".", group = item.group, label = "Repeat: " .. item.label, target = item })
            return
        end
    end
end

---@param c CopyCtx
local function title(c)
    if c.kind ~= "buffer" then
        return ("Copy · %s · %s"):format(c.scope, vim.fn.fnamemodify(c.path, ":t"))
    end
    return ("Copy · %s · %s"):format(c.scope, copy_as.detect(c.content.lines, c.filetype))
end

---@param c CopyCtx
---@param items table[]
local function show_picker(c, items)
    local function copy(picker, item)
        picker:close()
        if not item then return end
        item = item.target or item
        last_key = item.key
        if item.group == "content" then
            copy_as.copy(c.content, item.format)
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

    Snacks.picker.pick({
        title = title(c),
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
        preview = function(pctx)
            pctx.preview:reset()
            pctx.preview:minimal()
            pctx.preview:wo({ wrap = true })
            local item = pctx.item.target or pctx.item
            pctx.preview:set_lines({ item.group == "content" and "no preview available" or item.value })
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

---@param cmd_args? table args of the user command, nil when called from a mapping
function M.open(cmd_args)
    local c = context.resolve(cmd_args)
    local items = catalog.build(c)
    if #items == 0 then
        vim.notify("Nothing to copy here", vim.log.levels.WARN)
        return
    end
    add_repeat_item(items)
    show_picker(c, items)
end

vim.api.nvim_create_user_command("CopyMenu", M.open, { range = true, desc = "Copy path or content of buffer/selection" })

return M
