# tssh [user] host port
# SSH tới host, đổi tên tmux window thành user@host:port. User mặc định là root.
tssh() {
    local user host port
    case $# in
        2) user="root"; host="$1"; port="$2" ;;
        3) user="$1"; host="$2"; port="$3" ;;
        *)
            echo "Usage: tssh [user] host port   (user mặc định: root)" >&2
            return 1
            ;;
    esac

    [[ -n "$TMUX" ]] && tmux rename-window "$user@$host:$port"
    ssh -p "$port" "$user@$host"
}
