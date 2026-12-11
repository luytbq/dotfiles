---@return string
local get_visual_selected = function()
    local restore_reg = vim.fn.getreg('v')
    vim.cmd('normal! "vy')
    local selected_text = vim.fn.getreg('v')
    vim.fn.setreg('v', restore_reg)
    return selected_text
end

return {
    -- "folke/snacks.nvim",
    "snacks.nvim",
    ---@type snacks.Config
    keys = {
        -- LazyVim.root() resolves to the enclosing git repo, so after :cd into a
        -- subfolder the root-based explorer would still show the repo top.
        { "<leader>e", function() Snacks.explorer() end, desc = "Explorer Snacks (cwd)" },
        { "<leader>E", function() Snacks.explorer({ cwd = LazyVim.root() }) end, desc = "Explorer Snacks (root dir)" },
        { "<leader>fp", function() Snacks.picker() end, desc = "Snacks Pickers", },
        { "<leader>ff", function() Snacks.picker.files() end, desc = "Files", },
        { "<leader>fb", function() Snacks.picker.buffers({ layout = "select", }) end, desc = "Buffers" },
        { "<leader>fk", function() Snacks.picker.commands({
            layout = "select",
            confirm = function(picker, item)
                picker:close()
                vim.cmd(item.cmd)
        end, }) end, desc = "Commands" },
        { "<leader>ava", function() Snacks.picker.commands({
            layout = "select",
            pattern = "^avante",
            confirm = function(picker, item)
                picker:close()
                vim.cmd(item.cmd)
            end,
            })
        end,
        desc = "Avante",
        },

        { "<leader>fi", mode = "n", function() Snacks.picker.grep() end, desc = "Grep" },
        { "<leader>fi", mode = "v", function()
            Snacks.picker.grep({ search = get_visual_selected() })
        end,
        desc = "Grep Visual Selection",
    },
},
opts = {
    dashboard = {
        preset = {
            pick = function(cmd, opts)
                return LazyVim.pick(cmd, opts)()
            end,
            header = [[

            ,---,---,---,---,---,---,---,---,---,---,---,---,---,-------,
            |1/2| 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 0 | + | ' | <-    |
            |---'-,-'-,-'-,-'-,-'-,-'-,-'-,-'-,-'-,-'-,-'-,-'-,-'-,-----|
            | ->| | Q | W | E | R | T | Y | U | I | O | P | ] | ^ |     |
            |-----',--',--',--',--',--',--',--',--',--',--',--',--'|    |
            | Caps | A | S | D | F | G | H | J | K | L | \ | [ | * |    |
            |----,-'-,-'-,-'-,-'-,-'-,-'-,-'-,-'-,-'-,-'-,-'-,-'---'----|
            |    | < | Z | X | C | V | B | N | M | , | . | - |          |
            |----'-,-',--'--,'---'---'---'---'---'---'-,-'---',--,------|
            | ctrl |  | alt |                          |altgr |  | ctrl |
            '------'  '-----'--------------------------'------'  '------'


            Hello, World!


            ]],
            -- stylua: ignore
            ---@type snacks.dashboard.Item[]
            keys = {
                { icon = " ", key = "f", desc = "Find File", action = ":lua Snacks.dashboard.pick('files')" },
                { icon = " ", key = "n", desc = "New File", action = ":ene | startinsert" },
                { icon = " ", key = "g", desc = "Find Text", action = ":lua Snacks.dashboard.pick('live_grep')" },
                { icon = " ", key = "r", desc = "Recent Files", action = ":lua Snacks.dashboard.pick('oldfiles')" },
                { icon = " ", key = "c", desc = "Config", action = ":lua Snacks.dashboard.pick('files', {cwd = vim.fn.stdpath('config')})" },
                { icon = " ", key = "s", desc = "Restore Session", section = "session" },
                { icon = " ", key = "x", desc = "Lazy Extras", action = ":LazyExtras" },
                { icon = "󰒲 ", key = "l", desc = "Lazy", action = ":Lazy" },
                { icon = " ", key = "q", desc = "Quit", action = ":qa" },
            },
        },
    },
    picker = {
        ui_select = true,
        sources = {
            explorer = {
                actions = {
                    -- Explorer windows are floats, so wincmd h from them lands back on the
                    -- editor and vim-tmux-navigator never sees the left edge.
                    tmux_navigate_left = function()
                        if vim.env.TMUX then
                            vim.fn.system({ "tmux", "select-pane", "-L" })
                        else
                            vim.cmd("wincmd h")
                        end
                    end,
                },
                win = {
                    input = {
                        keys = {
                            ["<c-h>"] = { "tmux_navigate_left", mode = { "n", "i" } },
                        },
                    },
                    list = {
                        keys = {
                            -- Vietnamese input methods (e.g., ibus-bamboo using Telex) send a Backspace key event when the user types j, causing unwanted explorer_up behavior.
                            ["<BS>"] = false,
                            ["-"] = "explorer_up",
                            ["<c-h>"] = "tmux_navigate_left",
                        },
                    },
                },
            },
        },
        win = {
            input = {
                keys = {
                    ["<c-j>"] = false,
                    ["<c-k>"] = false,
                },
            },
            list = {
                keys = {
                    ["<c-j>"] = false,
                    ["<c-k>"] = false,
                },
            },
        },
    },
    -- xclip stays in the background to serve the clipboard, but inside the lazygit
    -- float it shares lazygit's terminal session and dies of SIGHUP when the float
    -- closes, emptying the clipboard. setsid detaches it from that session.
    lazygit = (vim.fn.has("linux") == 1 and vim.fn.executable("xclip") == 1) and {
        config = {
            os = {
                copyToClipboardCmd = "printf %s {{text}} | setsid xclip -selection clipboard -i >/dev/null 2>&1",
            },
        },
    } or nil,

},
}
