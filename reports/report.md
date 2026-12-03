# 🔍 Code Review Report

## Summary

| Metric | Value |
|--------|-------|
| **Overall Score** | 72/100 |
| **Files Reviewed** | 1 |
| **Critical Issues** | 0 |
| **High Priority Tests** | 1 |
| **Refactoring Opportunities** | 1 |

## 🎯 Top Recommendations

1. ⚠️ **Testing**: Add error handling tests
   - Files: tests/example.test.ts

2. 📝 **Refactoring**: Extract transformation logic
   - Files: src/example.ts

3. 💡 **Style**: Improve variable naming
   - Files: src/example.ts

## 📁 File Details

### 📄 `src/example.ts`

**Quality Score:** 72/100 | **Coverage:** ~78%

#### Issues (2)
  - Line 10: `high` Function is too long and handles multiple concerns
  - Line 25: `medium` Variable name is unclear

#### Test Gaps (1)
  - `ErrorHandler in line 30` (high priority)

---

*Generated at 2026-12-02T03:31:26.339Z • Duration: 5000ms*
