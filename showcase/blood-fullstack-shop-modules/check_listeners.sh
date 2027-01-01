#!/bin/sh
# Fails when a listener was derived but no program provides it, so it would never run. Prints its name, its module and why.
# It asks the compiler, so it does not depend on how the code is written. Run it from the workspace root:
#   ./check_listeners.sh             some function outside the tests must provide each listener
#   ./check_listeners.sh app.main    one of the programs named here must provide it
# It does not prove that they run: the compiler says which function provides a listener, not which code runs inside that `provide`.
# A listener in a test file (*_tests.blood) may be provided only by tests.
# It goes with one version of the library, which it prints first. When you change the `rev` of the library, copy it again.
# On Windows, run it in Git Bash. BLOOD is the command to use instead of `blood`.
version=0.2.1
blood=${BLOOD:-blood}
echo "check_listeners.sh $version"
stop() { printf 'check_listeners: %s\n' "$1" >&2; exit 2; }

# Who uses the names of standard input, one use per line: name, user, kind and place of the user, separated by tabs.
users() {
  answer=$(xargs -n 50 $blood show --callers --json) || { printf '%s\n' "$answer" >&2; return 1; }
  printf '%s\n' "$answer" | awk '
    function value(key) { return match(text, "\"" key "\":\"[^\"]*\"") ? substr(text, RSTART + length(key) + 4, RLENGTH - length(key) - 5) : "" }
    { gsub(/\r/, ""); n = split($0, part, /[{]"/)
      for (i = 2; i <= n; i++) {
        text = "\"" part[i]
        if (text ~ /^"target":/) target = value("target")
        else if (text ~ /^"name":/) { match(text, /"line":[0-9]*/); line = substr(text, RSTART + 7, RLENGTH - 7); print target "\t" value("name") "\t" value("kind") "\t" value("file") ":" line }
      } }'
}
of_kind() { awk -F '\t' -v kind="$1" '$3 == kind { print $2 }' | sort -u; }

# The listeners of code that does not compile would not be in the answers.
out=$($blood check 2>&1) || { printf '%s\n' "$out" >&2; stop "the workspace does not compile"; }

# Every derive of a listener uses `subscribe`. A listener function gives an impl of its derive, and that gives the layer.
derives=$(echo events.internal.subscribe | users) || stop "cannot find the library"
derives=$(printf '%s\n' "$derives" | of_kind trait)
[ -n "$derives" ] || stop "cannot find the derives of the library"
impls=$(printf '%s\n' "$derives" | users) || stop "cannot list the listeners"
names=$(printf '%s\n' "$impls" | of_kind impl)
[ -n "$names" ] || { echo "ok: there are no listeners"; exit 0; }
layers=$(printf '%s\n' "$names" | users) || stop "cannot list the layers of the listeners"

# From each layer up, through any number of bundles and functions.
uses=; seen=; next=$(printf '%s\n' "$layers" | of_kind impl)
while [ -n "$next" ]; do
  more=$(printf '%s\n' "$next" | users) || stop "cannot tell who provides the listeners"
  uses=$(printf '%s\n%s' "$uses" "$more"); seen=$(printf '%s\n%s' "$seen" "$next")
  next=$(printf '%s\n--\n%s\n' "$seen" "$more" | awk -F '\t' '$0 == "--" { rest = 1; next } !rest { seen[$1]; next } $3 != "test" && $2 != "" && !($2 in seen) { print $2 }' | sort -u)
done

printf '%s\n--\n%s\n--\n%s\n' "$impls" "$layers" "$uses" | awk -F '\t' -v entries="$*" '
  function in_tests(place) { return place ~ /_(tests|test|spec)\.blood:/ }
  function climb(name,   i, user) {
    for (i = 1; i <= count[name]; i++) {
      user = who[name, i]
      if (user in visited) continue
      visited[user]
      if (kind[user] == "bundle") bundles = bundles " " user
      else if (kind[user] == "test" || in_tests(place[user])) tests = 1
      else if (kind[user] == "fn") { if (entries == "" || user in wanted) program = 1; else others = 1 }
      climb(user)
    }
  }
  BEGIN { n = split(entries, e, " "); for (i = 1; i <= n; i++) wanted[e[i]] }
  $0 == "--" { part++; next }
  !part { at[$2] = $4; next }
  part == 1 { listener[++total] = $2; at[$2] = at[$1]; next }
  $2 != "" { who[$1, ++count[$1]] = $2; kind[$2] = $3; place[$2] = $4 }
  END {
    for (k = 1; k <= total; k++) {
      split("", visited); bundles = ""; program = others = tests = 0
      climb(listener[k])
      if (program || (tests && in_tests(at[listener[k]]))) continue
      if (others) why = "only other programs provide it"
      else if (tests) why = "only tests provide it"
      else if (bundles != "") why = "it is in" bundles ", but no program provides that"
      else why = "it is in no bundle"
      name = listener[k]; sub(/\.Listener$/, "", name); module = name; sub(/\.[^.]*$/, "", module)
      print "missing: " name ", in module " module " (" at[listener[k]] "): " why; bad++
    }
    if (bad) { print bad " of " total " listeners would never run"; exit 1 }
    print "ok: " total " listeners, each one is provided somewhere in " (entries == "" ? "a function outside the tests" : "the programs named")
    print "limit: this does not prove that they run. The compiler says which function provides a listener, not which code runs inside that `provide`"
  }'
