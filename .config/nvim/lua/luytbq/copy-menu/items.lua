local copy_as = require("luytbq.copy-as")
local java = require("luytbq.copy-menu.java")

local fm = vim.fn.fnamemodify

local is = {}
function is.named(c) return c.path ~= "" end
function is.file(c) return is.named(c) and c.kind ~= "dir" end
function is.dir(c) return c.kind == "dir" end
-- Only a buffer has a cursor, hence line numbers and the method under it.
function is.buffer(c) return is.named(c) and c.kind == "buffer" end
function is.java(c) return is.file(c) and c.filetype == "java" end
function is.java_buffer(c) return is.buffer(c) and c.filetype == "java" end

local function line_suffix(c)
    return c.l1 == c.l2 and (":" .. c.l1) or (":" .. c.l1 .. "-" .. c.l2)
end

local M = {}

-- Path entries in display order. `when` omitted means always shown; a `value`
-- returning nil or "" hides the entry too.
-- Lowercase key copies the bare path, uppercase appends the line number.
-- Keys must stay single-char: a 'd' prefix gets taken by the delete operator and which-key.
---@type { key: string, label: string, when?: fun(c: CopyCtx): boolean, value: fun(c: CopyCtx): string? }[]
M.paths = {
    { key = "f", label = "File name", when = is.file, value = function(c) return fm(c.path, ":t") end },
    { key = "F", label = "File name with line number", when = is.buffer, value = function(c) return fm(c.path, ":t") .. line_suffix(c) end },
    { key = "n", label = "Dir name", when = is.dir, value = function(c) return fm(c.path, ":t") end },
    { key = "r", label = "Related path", when = is.named, value = function(c) return fm(c.path, ":.") end },
    { key = "R", label = "Related path with line number", when = is.buffer, value = function(c) return fm(c.path, ":.") .. line_suffix(c) end },
    { key = "a", label = "Absolute path", when = is.named, value = function(c) return c.path end },
    { key = "A", label = "Absolute path with line number", when = is.buffer, value = function(c) return c.path .. line_suffix(c) end },
    -- 'h' mirrors the :h modifier.
    { key = "d", label = "Related dir path", when = is.file, value = function(c) return fm(c.path, ":.:h") end },
    { key = "h", label = "Absolute dir path", when = is.file, value = function(c) return fm(c.path, ":h") end },
    { key = "p", label = "Package name", when = is.java, value = java.package },
    { key = "c", label = "Full class name", when = is.java, value = java.class },
    { key = "M", label = "Full class name + method", when = is.java_buffer, value = java.method_reference },
}

local CONTENT_KEYS = { opdtk = "o", html = "t", markdown_html = "m", plain = "s" }

-- Content formats offered for ctx.content, the detected one first under 'y'.
---@param c CopyCtx
function M.contents(c)
    if not c.content then return {} end
    local recommended, others = copy_as.choices(c.content, c.filetype)
    local items = {
        { key = "y", format = recommended, label = copy_as.formats[recommended].label .. " (detected)" },
    }
    for _, id in ipairs(others) do
        table.insert(items, { key = CONTENT_KEYS[id], format = id, label = copy_as.formats[id].label })
    end
    return items
end

---@param c CopyCtx
---@return table[] items with key, label, group, and value (path) or format (content)
function M.build(c)
    local items = {}
    for _, def in ipairs(M.paths) do
        if not def.when or def.when(c) then
            local value = def.value(c)
            if value and value ~= "" then
                table.insert(items, { key = def.key, label = def.label, group = "path", value = value })
            end
        end
    end
    for _, item in ipairs(M.contents(c)) do
        item.group = "content"
        table.insert(items, item)
    end
    return items
end

return M
