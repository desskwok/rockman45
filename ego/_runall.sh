set -u
cd /c/Users/kwoky/Temp/rockman45/ego
echo "== run4 =="; python run4.py
echo "== verify_shas =="; node verify_shas.mjs 2>&1 | tail -8
echo "== chk-home =="; node --import ./ego-shim.mjs chk-home.mjs 2>&1 | head -3
echo "== chk-btn =="; node --import ./ego-shim.mjs chk-btn.mjs 2>&1 | head -3
echo "== visual-check =="; node --import ./ego-shim.mjs visual-check.mjs 2>&1 | head -3
echo "== zz_fixedbar =="; node --import ./ego-shim.mjs zz_fixedbar.mjs 2>&1 | head -3
echo "== zz_railfit =="; node --import ./ego-shim.mjs zz_railfit.mjs 2>&1 | head -3; echo "railfit exit=$?"
echo "== audit =="; node --import ./ego-shim.mjs audit_views.mjs >/dev/null 2>&1; python build_audit.py 2>&1 | tail -3
