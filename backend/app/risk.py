from typing import Tuple, Optional, List
from sqlalchemy.orm import Session
from app.models import Expense, Rule


ALLOWED_CATEGORIES = ["meal", "transport", "office"]


from app.models import Expense, Rule, SystemRule


ALLOWED_CATEGORIES = ["meal", "transport", "office"]


import ast

def validate_condition(condition: str) -> bool:
    """
    验证表达式是否安全且合法。
    禁止直接输入数字(如 "1")或非法表达式。
    """
    if not condition or not isinstance(condition, str):
        return False
    
    # 禁止纯数字表达式，如 "1", "100"
    if condition.strip().isdigit():
        return False

    # 定义允许的变量名
    ALLOWED_NAMES = {"amount", "category", "merchant", "date", "invoice_number", "is_duplicate"}
    
    try:
        tree = ast.parse(condition, mode='eval')
        for node in ast.walk(tree):
            # 只允许访问指定的变量
            if isinstance(node, ast.Name):
                if node.id not in ALLOWED_NAMES:
                    return False
            # 禁止调用函数
            elif isinstance(node, ast.Call):
                return False
            # 禁止属性访问
            elif isinstance(node, ast.Attribute):
                return False
        return True
    except:
        return False

def evaluate_risk(
    amount: float,
    date: str,
    merchant: str,
    category: str,
    db: Session,
    user_id: str,
    invoice_number: Optional[str] = None
) -> Tuple[str, Optional[str]]:
    """
    使用动态配置评估风险。
    逻辑：系统预制规则 -> 用户自定义规则 -> 重复性检查
    """

    # 1. 核心：计算重复性（仅针对已确认入库的发票，且区分用户）
    is_duplicate = False
    if invoice_number:
        is_duplicate = db.query(Expense).filter(
            Expense.user_id == user_id, # 关键：数据隔离，只检查当前用户的记录
            Expense.invoice_number == invoice_number,
            Expense.is_confirmed == True # 关键：只有确认入库的才算重复
        ).first() is not None

    # 2. 获取规则
    system_rules = db.query(SystemRule).filter(SystemRule.is_active == True).all()
    user_rules = db.query(Rule).filter(Rule.user_id == user_id).all()

    final_status = "已通过"
    reasons = []

    # 注入上下文
    context = {
        "amount": amount,
        "category": category,
        "merchant": merchant,
        "date": date,
        "invoice_number": invoice_number,
        "is_duplicate": is_duplicate
    }

    # 3. 执行系统规则 (优先级最高)
    for s_rule in system_rules:
        try:
            if eval(s_rule.condition, {"__builtins__": {}}, context):
                reasons.append(f"触发系统规则 '{s_rule.name}': {s_rule.action}")
                if s_rule.action == "已拒绝": final_status = "已拒绝"
                elif s_rule.action == "待核查" and final_status != "已拒绝": final_status = "待核查"
        except: pass

    # 4. 执行用户规则
    if final_status != "已拒绝":
        for u_rule in user_rules:
            try:
                if eval(u_rule.condition, {"__builtins__": {}}, context):
                    reasons.append(f"触发个人规则 '{u_rule.name}': {u_rule.action}")
                    if u_rule.action == "已拒绝": final_status = "已拒绝"
                    elif u_rule.action == "待核查" and final_status != "已拒绝": final_status = "待核查"
            except: pass

    # 5. 强制性兜底判断 (即使没有规则，重复报销也必须报错)
    if is_duplicate:
        reasons.append("系统拦截：该发票已确认入库，禁止重复报销")
        final_status = "已拒绝"

    risk_reason = "; ".join(reasons) if reasons else None
    return final_status, risk_reason
