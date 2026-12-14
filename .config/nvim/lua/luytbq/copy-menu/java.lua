local M = {}

local JAVA_TYPE_DECLS = {
    class_declaration = true,
    interface_declaration = true,
    enum_declaration = true,
    record_declaration = true,
    annotation_type_declaration = true,
}

---@param ctx CopyCtx
---@return string[]
local function source_lines(ctx)
    if ctx.kind == "buffer" then
        return vim.api.nvim_buf_get_lines(0, 0, -1, false)
    end
    local ok, lines = pcall(vim.fn.readfile, ctx.path)
    return ok and lines or {}
end

---@param ctx CopyCtx
---@return string? package nil for the default package
function M.package(ctx)
    for _, line in ipairs(source_lines(ctx)) do
        local package = line:match("^%s*package%s+([%w_.]+)%s*;")
        if package then return package end
    end
end

-- In the default package the class name alone is already fully qualified.
---@param ctx CopyCtx
---@return string
function M.class(ctx)
    local package = M.package(ctx)
    local class = vim.fn.fnamemodify(ctx.path, ":t:r")
    return package and (package .. "." .. class) or class
end

-- Method whose declaration header (annotations through the line holding '{')
-- contains the cursor line; nil when the cursor is in a body or outside any method.
---@return string? method
---@return string[]? types enclosing type names, outermost first
local function method_at_cursor()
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

-- pkg.Outer.Inner#method: IntelliJ "Copy Reference" format, also accepted
-- by Surefire -Dtest and Javadoc {@link}. Overloads are not disambiguated.
-- Reads the cursor, so it must run before the picker takes focus.
---@param ctx CopyCtx
---@return string?
function M.method_reference(ctx)
    local method, types = method_at_cursor()
    if not method then return nil end
    local package = M.package(ctx)
    return (package and (package .. ".") or "") .. table.concat(types, ".") .. "#" .. method
end

return M
