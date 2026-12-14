local copy_as = require("luytbq.copy-as")

local M = {}

---@class CopyCtx
---@field kind "buffer"|"file"|"dir"
---@field path string absolute path, "" for an unnamed buffer
---@field filetype string
---@field scope string shown in the picker title
---@field l1? integer only for kind "buffer"
---@field l2? integer only for kind "buffer"
---@field content? CopyAsContent nil hides the content group

local VISUAL_REGTYPE = { v = "c", V = "l", ["\22"] = "b" }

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

-- Tried in order; the first one returning a context wins.
---@type (fun(cmd_args?: table): CopyCtx?)[]
local resolvers = {
    -- Snacks explorer: the focused tree entry, not the list buffer itself.
    function()
        if vim.bo.filetype ~= "snacks_picker_list" then return end
        local picker = Snacks.picker.get({ source = "explorer" })[1]
        local item = picker and picker:current()
        if not item or not item.file then return end
        if VISUAL_REGTYPE[vim.fn.mode()] then vim.cmd("normal! \27") end
        return {
            kind = item.dir and "dir" or "file",
            path = item.file,
            filetype = vim.filetype.match({ filename = item.file }) or "",
            scope = "explorer",
        }
    end,

    function(cmd_args)
        local content, l1, l2, scope = read_scope(cmd_args)
        return {
            kind = "buffer",
            path = vim.fn.expand("%:p"),
            filetype = vim.bo.filetype,
            scope = scope,
            l1 = l1,
            l2 = l2,
            content = content,
        }
    end,
}

---@param cmd_args? table
---@return CopyCtx
function M.resolve(cmd_args)
    for _, resolve in ipairs(resolvers) do
        local ctx = resolve(cmd_args)
        if ctx then return ctx end
    end
    error("copy-menu: no context resolver matched")
end

return M
