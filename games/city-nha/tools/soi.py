"""Chạy check_hero.py của skill blender-model nhưng khoá Cycles ở 2 luồng (máy đang chung nhiều nhóm)."""
import bpy, importlib.util, os, sys
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'heroes'))
spec = importlib.util.spec_from_file_location('check_hero', os.path.join(root, '.claude/skills/blender-model/scripts/check_hero.py'))
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); old = m.setup
def setup(px):
    old(px); r = bpy.context.scene.render; r.threads_mode, r.threads = 'FIXED', 2; bpy.context.scene.cycles.samples = 16
m.setup = setup; m.main()
