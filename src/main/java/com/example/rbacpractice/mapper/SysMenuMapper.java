package com.example.rbacpractice.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.example.rbacpractice.entity.SysMenu;
import org.apache.ibatis.annotations.Param;

import java.util.List;

public interface SysMenuMapper extends BaseMapper<SysMenu> {

    List<SysMenu> selectMenusByRoleId(@Param("roleId") Long roleId);
}
