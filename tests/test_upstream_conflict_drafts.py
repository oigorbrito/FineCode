import importlib.util
import os
from pathlib import Path
from types import SimpleNamespace
import unittest
import tempfile
from unittest.mock import patch

os.environ.setdefault("GITHUB_REPOSITORY", "example/FineCode")
os.environ.setdefault("GITHUB_TOKEN", "offline")
source = Path(__file__).resolve().parents[1] / "scripts" / "import_upstream_prs.py"
spec = importlib.util.spec_from_file_location("upstream_review_import", source)
if spec is None or spec.loader is None:
    raise ImportError(f"Cannot load upstream importer: {source}")
importer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(importer)

UPSTREAM = {
    "number": 42, "title": "fix: example", "state": "open", "draft": False,
    "html_url": "https://github.com/earendil-works/pi/pull/42",
    "head": {"sha": "b" * 40}
}

class ReviewDraftTests(unittest.TestCase):
    def test_conflict_creates_draft_without_applying_code(self):
        git_calls, requests = [], []
        def fake_git(*args, **kwargs):
            git_calls.append(args)
            return SimpleNamespace(returncode=0, stdout=b"")
        def fake_api(path, method="GET", data=None, accept=None):
            requests.append((path, method, data))
            if path.endswith("/pulls") and method == "POST":
                return {"number": 777}
            return {}
        original_cwd = os.getcwd()
        try:
            with tempfile.TemporaryDirectory() as tmp:
                try:
                    os.chdir(tmp)
                    with patch.object(importer, "git", fake_git), \
                         patch.object(importer, "git_sha", return_value="c" * 40), \
                         patch.object(importer, "api", fake_api), \
                         patch.object(importer, "sync_pr_labels"), \
                         patch.object(importer, "TARGET", "example/FineCode"):
                        result = importer.stage_conflict_review(UPSTREAM, "upstream/pi-pr-42")
                    manifest = Path("upstream-review/pi-pr-42.md")
                    self.assertTrue(manifest.is_file())
                    self.assertIn("No upstream code has been applied", manifest.read_text())
                finally:
                    os.chdir(original_cwd)
        finally:
            os.chdir(original_cwd)
        self.assertEqual(result, "review_only_created")
        created = next(data for path, method, data in requests
                       if method == "POST" and path.endswith("/pulls"))
        self.assertTrue(created["draft"])
        self.assertIn("CODE NOT APPLIED", created["body"])
        self.assertIn("finecode-upstream-review-only:", created["body"])
        self.assertTrue(any(cmd[0] == "push" for cmd in git_calls))
        self.assertFalse(any("--force" in cmd or "--force-with-lease" in cmd for cmd in git_calls))
        self.assertFalse(any(cmd[0] == "apply" for cmd in git_calls))

    def test_review_only_refreshes_upstream_sha_without_force(self):
        old, new, tip = "a" * 40, "b" * 40, "c" * 40
        upstream = dict(UPSTREAM)
        calls, patches = [], []
        def fake_git(*args, **kwargs):
            calls.append(args)
            return SimpleNamespace(returncode=0, stdout=b"")
        def fake_api(path, method="GET", data=None, accept=None):
            if method == "PATCH":
                patches.append(data)
            return {}
        original_cwd = os.getcwd()
        try:
            with tempfile.TemporaryDirectory() as tmp:
                try:
                    os.chdir(tmp)
                    Path("upstream-review").mkdir()
                    with patch.object(importer, "git", fake_git), \
                         patch.object(importer, "git_sha", side_effect=[tip, "d" * 40]), \
                         patch.object(importer, "api", fake_api), \
                         patch.object(importer, "TARGET", "example/FineCode"):
                        result = importer.refresh_conflict_review(
                            {"number": 777}, upstream, "upstream/pi-pr-42", old, tip)
                    self.assertIn(new, Path("upstream-review/pi-pr-42.md").read_text())
                finally:
                    os.chdir(original_cwd)
        finally:
            os.chdir(original_cwd)
        self.assertEqual(result, "review_only_updated")
        self.assertEqual(len(patches), 1)
        self.assertIn(new, patches[0]["body"])
        self.assertTrue(any(cmd[0] == "push" for cmd in calls))

    def test_divergence_blocks_refresh(self):
        git_calls = []
        with patch.object(importer, "git", side_effect=lambda *a, **k: git_calls.append(a) or SimpleNamespace(stdout=b"")), \
             patch.object(importer, "git_sha", return_value="d" * 40), \
             patch.object(importer, "api") as api:
            result = importer.refresh_conflict_review(
                {"number": 777}, UPSTREAM, "upstream/pi-pr-42", "a" * 40, "c" * 40)
        self.assertEqual(result, "conflict")
        self.assertFalse(any(cmd[0] == "push" for cmd in git_calls))
        api.assert_not_called()

    def test_import_one_routes_incompatible_initial_patch_to_review_draft(self):
        self._assert_initial_patch_failure(reverse_returncode=1,
                                           expected="review_only_created")

    def test_import_one_recognizes_already_applied_initial_patch(self):
        self._assert_initial_patch_failure(reverse_returncode=0,
                                           expected="existing")

    def _assert_initial_patch_failure(self, reverse_returncode, expected):
        calls = []
        patch_bytes = b"diff --git a/a b/a"
        apply_cmd = ("apply", *importer.EXCLUDE_APPLY_ARGS, "--3way", "--index", "-")
        reverse_cmd = ("apply", *importer.EXCLUDE_APPLY_ARGS, "--reverse", "--check", "-")
        def fake_git(*args, **kwargs):
            calls.append(args)
            if args == apply_cmd or args == reverse_cmd:
                self.assertEqual(kwargs.get("input_data"), patch_bytes)
                self.assertFalse(kwargs.get("ok"))
                return SimpleNamespace(
                    returncode=1 if args == apply_cmd else reverse_returncode,
                    stdout=b"")
            if args[0] == "apply":
                raise AssertionError(args)
            return SimpleNamespace(returncode=0, stdout=b"")
        def fake_api(path, method="GET", data=None, accept=None):
            if path.endswith("/pulls/42") and accept == "application/vnd.github.v3.patch":
                return patch_bytes
            if path.endswith("/pulls/42") and method == "GET":
                return UPSTREAM
            raise AssertionError((path, method, accept))
        with patch.object(importer, "existing_pr", return_value=None), \
             patch.object(importer, "api", side_effect=fake_api), \
             patch.object(importer, "git", side_effect=fake_git), \
             patch.object(importer, "stage_conflict_review", return_value="review_only_created") as stage:
            result = importer.import_one({"number": 42})
        self.assertEqual(result, expected)
        if reverse_returncode:
            stage.assert_called_once_with(UPSTREAM, "upstream/pi-pr-42")
        else:
            stage.assert_not_called()
        self.assertEqual([cmd for cmd in calls if cmd[0] == "apply"],
                         [apply_cmd, reverse_cmd])
        self.assertFalse(any(cmd[0] == "push" for cmd in calls))


if __name__ == "__main__":
    unittest.main()
