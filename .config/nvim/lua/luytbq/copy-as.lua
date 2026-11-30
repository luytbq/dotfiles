local M = {}

local HTML_FILETYPES = { html = true, htm = true, xhtml = true, vue = true, svelte = true }
local MARKDOWN_FILETYPES = { markdown = true, ["markdown.mdx"] = true, mdx = true }

---@param lines string[]
---@param filetype string
---@return "html"|"markdown"|"text"
function M.detect(lines, filetype)
    if HTML_FILETYPES[filetype] then
        return "html"
    end
    if MARKDOWN_FILETYPES[filetype] then
        return "markdown"
    end

    local text = table.concat(lines, "\n")
    local head = text:match("^%s*(<[!%w]+)")
    if head then
        head = head:lower()
        if head == "<figure" or head == "<table" or head == "<html" or head == "<!doctype" then
            return "html"
        end
    end
    local _, tags = text:gsub("</?%a[%w-]*[^<>]*>", "")
    if tags >= 10 and tags >= #lines then
        return "html"
    end

    for i, line in ipairs(lines) do
        if line:match("^#+%s") then
            return "markdown"
        end
        local next_line = lines[i + 1]
        if line:match("^%s*|.*|%s*$") and next_line and next_line:match("^%s*|?%s*:?%-%-%-*:?%s*|") then
            return "markdown"
        end
    end
    return "text"
end

local function xclip(text, target, on_done)
    -- xclip forks a child that keeps serving the selection; that child inherits any
    -- stdout/stderr pipe, so capturing them would delay on_exit until the clipboard is
    -- taken over. detach keeps the child alive when nvim exits.
    vim.system({ "xclip", "-selection", "clipboard", "-t", target, "-i" },
        { stdin = text, stdout = false, stderr = false, detach = true },
        vim.schedule_wrap(function(res) on_done(res.code == 0, res.code ~= 0 and ("xclip exited with code " .. res.code) or nil) end))
end

local function markdown_to_html(text, on_done)
    vim.system({ "pandoc", "-f", "gfm", "-t", "html" }, { stdin = text, text = true },
        vim.schedule_wrap(function(res)
            if res.code ~= 0 then
                on_done(nil, "pandoc failed: " .. (res.stderr or ""))
            else
                on_done(res.stdout)
            end
        end))
end

-- Same renderer as the op-ticket-deploy-prod skill, so the clipboard matches the .html it writes.
local OPDTK_RENDER = vim.fn.expand("~/projects/onepay/.claude/skills/op-ticket-deploy-prod/render.py")

M.formats = {
    opdtk = {
        label = "Markdown rendered as HTML - OPDTK",
        available = function(content)
            return vim.api.nvim_buf_get_name(0):find("onepay", 1, true) ~= nil
                and content.text:find("| **I. ", 1, true) ~= nil
                and vim.fn.filereadable(OPDTK_RENDER) == 1
        end,
        copy = function(content, done)
            vim.system({ "python3", "-I", OPDTK_RENDER, "-" }, { stdin = content.text, text = true },
                vim.schedule_wrap(function(res)
                    if res.code ~= 0 then
                        return done(false, "render.py failed: " .. (res.stderr or ""))
                    end
                    xclip(res.stdout, "text/html", done)
                end))
        end,
    },
    html = {
        label = "HTML (text/html)",
        copy = function(content, done) xclip(content.text, "text/html", done) end,
    },
    markdown_html = {
        label = "Markdown rendered as HTML (text/html)",
        available = function() return vim.fn.executable("pandoc") == 1 end,
        copy = function(content, done)
            markdown_to_html(content.text, function(html, err)
                if not html then
                    return done(false, err)
                end
                xclip(html, "text/html", done)
            end)
        end,
    },
    plain = {
        label = "Plain text (text/plain)",
        copy = function(content, done)
            vim.fn.setreg("+", content.lines, content.regtype)
            done(true)
        end,
    },
}

local RECOMMENDED = { html = "html", markdown = "markdown_html", text = "plain" }
local ORDER = { "html", "markdown_html", "plain" }

---@class CopyAsContent
---@field lines string[]
---@field text string
---@field regtype "c"|"l"|"b"

---@param content CopyAsContent
---@param format_id string
---@param on_done? fun(ok: boolean, err?: string)
function M.copy(content, format_id, on_done)
    local format = M.formats[format_id]
    format.copy(content, function(ok, err)
        if ok then
            vim.notify(("Copied %d line(s) as %s"):format(#content.lines, format.label), vim.log.levels.INFO)
        else
            vim.notify("CopyAs " .. format.label .. ": " .. tostring(err), vim.log.levels.ERROR)
        end
        if on_done then on_done(ok, err) end
    end)
end

---@param lines string[]
---@param regtype? "c"|"l"|"b"
---@return CopyAsContent
function M.content(lines, regtype)
    return { lines = lines, text = table.concat(lines, "\n") .. "\n", regtype = regtype or "l" }
end


---@param content CopyAsContent
---@param filetype string
---@return string recommended format id
---@return string[] others available format ids, excluding the recommended one
function M.choices(content, filetype)
    local function available(id)
        local f = M.formats[id]
        return not f.available or f.available(content)
    end

    local recommended = RECOMMENDED[M.detect(content.lines, filetype)]
    if not available(recommended) then
        recommended = "plain"
    end

    local others = {}
    if available("opdtk") then
        table.insert(others, "opdtk")
    end
    for _, id in ipairs(ORDER) do
        if id ~= recommended and available(id) then
            table.insert(others, id)
        end
    end
    return recommended, others
end

return M
